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

    /* One-line flip: true = main game HUD above the dive,
       false = dive covers the whole app and the game HUD sits behind it
       (the in-dive HUD button toggles it at runtime). */
    const HUD_ABOVE_DIVE = false;
    const DIVE_Z = 2147483100;
    const HUD_Z = 2147483200;
    const MAX_DEPTH = KO.MAX_DEPTH || 7000;
    /* Visual depth is compressed at the top and stretched in the deep:
       sunlight and fish belong to the first few hundred metres, while the
       midnight, abyss and hadal zones get most of the visual range.  The
       metre numbers, ruler and rewards still use the real depth. */
    const DEPTH_CURVE = Object.freeze([[0, 0], [0.025, 0.34], [0.05, 0.52], [0.125, 0.70], [0.25, 0.82], [0.5, 0.92], [0.75, 0.97], [1, 1]]);
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const depthRatio = (d) => {
      const x = clamp((Number(d) || 0) / MAX_DEPTH, 0, 1);
      for (let i = 1; i < DEPTH_CURVE.length; i += 1) {
        const a = DEPTH_CURVE[i - 1], b = DEPTH_CURVE[i];
        if (x <= b[0]) return a[1] + (b[1] - a[1]) * ((x - a[0]) / (b[0] - a[0]));
      }
      return 1;
    };
    /* v19-53: every dive takes exactly 5 s, regardless of depth or speed. */
    const SINK_MS = 5000;
    const VERDICT_MS = 1400;
    const SO_CLOSE_MS = 3600;
    const COUNTDOWN_START = 3;
    const HUD_PREF_KEY = 'bo-krillion-hud';
    const MUSIC_MIN = 0.12;
    const AMBIENCE_BLOCK_MS = 15000;
    const AMBIENCE_FADE_S = 1.2;
    const AMBIENCE_VOLUME = 0.55;
    const CLOCK_SEGMENTS = 12;
    const WORLD_VH = 260;
    const CAMERA_VH = 200;
    const DEPTH_TOP_VH = 35;
    /* The scene Krill travels down a clear column on the right: above the
       topbar at the surface, between the topbar and the prompt card on the
       middle depths, and below the prompt card for a 1-in-a-Krillion dive.
       Anchors sit on the real rarity depths so the sprite never parks on the
       prompt, the ruler or the controls on iPad portrait or desktop. */
    const KRILL_TOP_ANCHORS = Object.freeze([
      [0, 20],
      [depthRatio(KO.RARITIES.common.m), 20.8],
      [depthRatio(KO.RARITIES.uncommon.m), 42],
      [depthRatio(KO.RARITIES.schoolar.m), 44],
      [depthRatio(KO.RARITIES.rare.m), 46],
      [depthRatio(KO.RARITIES.legendary.m), 48],
      [1, 78]
    ]);
    const RULER_PAD = 8;
    const RULER_LABEL_POOL = 14;
    const RULER_TICK_POOL = 40;
    const RULER_SCROLL_AT = 0.68;
    const RULER_LABELS = Object.freeze([0, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 4000, 5000, 6000, 7000]);
    const RULER_EXT_LABELS = Object.freeze([8000, 10000, 12500, 15000, 20000, 25000, 30000, 40000, 50000, 60000, 70000, 80000, 100000, 125000, 150000, 200000, 250000, 300000, 400000, 500000, 750000, 1000000]);
    const RULER_TICKS = Object.freeze([0, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 600, 750, 850, 1000, 1250, 1500, 1750, 2000, 2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000]);
    const SINK_NARR = {
      'en-US': [[0, 'your dive is sinking…'], [50, '{n} m · the reef begins'], [100, '{n} m · half the reef is bleached'], [200, '{n} m · the light starts to fade'], [300, '{n} m · the twilight water'], [600, '{n} m · the deep cuts darken'], [1000, '{n} m · one in a krillion'], [1500, '{n} m · the abyss opens'], [3000, '{n} m · the midnight zone'], [5000, '{n} m · the hadal trench'], [7000, '{n} m · the bottom of the sea']],
      es: [[0, 'tu inmersión se está hundiendo…'], [50, '{n} m · empieza el arrecife'], [100, '{n} m · medio arrecife está blanqueado'], [200, '{n} m · la luz empieza a apagarse'], [300, '{n} m · el agua crepuscular'], [600, '{n} m · se oscurecen los cortes profundos'], [1000, '{n} m · uno entre un krillón'], [1500, '{n} m · se abre el abismo'], [3000, '{n} m · la zona de medianoche'], [5000, '{n} m · la fosa hadal'], [7000, '{n} m · el fondo del mar']],
      fr: [[0, 'ta plongée descend…'], [50, '{n} m · le récif commence'], [100, '{n} m · la moitié du récif est blanchie'], [200, '{n} m · la lumière commence à faiblir'], [300, '{n} m · l’eau crépusculaire'], [600, '{n} m · les coupures profondes s’assombrissent'], [1000, '{n} m · un sur un krillion'], [1500, '{n} m · l’abîme s’ouvre'], [3000, '{n} m · la zone de minuit'], [5000, '{n} m · la fosse hadale'], [7000, '{n} m · le fond de la mer']]
    };

    const T = {
      'en-US': {
        title: 'In the Ocean', sub: 'A new shelf of prompts every day. The rarer your answer, the deeper you go.',
        close: 'Close', dive: 'Dive Classic', resume: 'Continue Classic', divePlain: 'Dive', resumePlain: 'Continue', again: 'Back to the shelf',
        right: 'Right!', wrong: 'Not in these waters.', missed: 'Too slow.',
        answer: 'Your answer', noAnswer: 'not answered', submit: 'Answer',
        xp: 'XP', gems: 'Ocean Gems', best: 'Best depth', today: 'Today',
        snowballTitle: 'Snowball of memories', snowballBody: 'Your deepest dive so far: {n} m.', snowballEmpty: 'No dives recorded yet.',
        depthBonus: 'Depth bonus', total: 'Dive complete', saved: 'Saved to your profile',
        closed: 'All of today\u2019s prompts dived. Come back tomorrow for a new sea.',
        classic: 'Classic', endless: 'Endless',
        classicNote: 'Classic · timed dives, unlimited replays',
        divesToday: 'Dives today: {n}', depthNow: 'DEPTH {n} m',
        unlimited: 'Endless · timed dives, no XP or gems',
        unlimitedStart: 'Dive Endless', finished: 'Out of air', shop: 'Krill skins',
        air: 'Air', airAria: '{n} of 3 tanks of air left',
        noCatch: 'NO CATCH', passed: 'Passed', timeUp: 'Time is up',
        noCatchNote: 'No answer counted for this prompt',
        noCatchBadge: 'No catch', airDrop: 'Air −1 tank · {n} of 3 left',
        notAccepted: '“{answer}” was not accepted',
        outOfAir: 'Out of air',
        shopTitle: 'Krill skins · pay with Ocean Gems', equipped: 'Wearing it',
        buy: 'Buy', wear: 'Wear', cant: 'not enough gems', cantBucks: 'not enough Krilli Bucks',
        errOwned: 'You already own that krill', errGems: 'Not enough Ocean Gems', errNotOwned: 'You have not bought that krill yet', errSkin: 'No such skin',
        bucks: 'Krilli Bucks', accessories: 'Accessories', accessoriesTitle: 'Accessories · pay with Krilli Bucks', trails: 'Trails', trailsTitle: 'Trails · pay with Krilli Bucks',
        errBucks: 'Not enough Krilli Bucks', errOwnedAccessory: 'You already own that accessory', errNotOwnedAccessory: 'You have not bought that accessory yet', errAccessory: 'No such accessory',
        errOwnedTrail: 'You already own that trail', errNotOwnedTrail: 'You have not bought that trail yet', errTrail: 'No such trail',
        shopKrillionTitle: 'The Krillion Shop', shopTagline: 'Spend Krillibucks on vouchers and jokers. They last until this dive ends.',
        shopVouchers: 'Vouchers', shopJokers: 'Jokers', shopBuy: 'Buy', shopOwned: 'Owned', shopContinue: 'Continue',
        shopActive: 'Active this dive', shopNoActive: 'No vouchers or jokers yet.', shopNothing: 'Nothing in stock.',
        shopPrice: '{n} Krillibucks', shopSell: 'Sell +{n}', shopSellAria: 'Sell {name} for {n} Krillibucks',
        shopJokersCount: '{a}/{b} jokers', shopVouchersCount: '{a} vouchers', shopFull: 'Jokers full — sell one first',
        shopPoor: 'Not enough Krillibucks', shopLocked: 'The Krillion Shop unlocks at your next rank.',
        shopUnlockNext: 'Unlocks at your next rank', shopFaucetReady: 'Faucet Ready', shopFaucetAria: 'Open the Faucet',
        shopVoucherTag: 'Voucher', shopJokerTag: 'Joker', shopSellNote: 'Sells for {n} Krillibucks',
        shopStep: 'Shop after prompt {n}',
        modePick: 'Choose a dive mode', modeClassic: 'Classic', modeBalatro: 'Balatro-styled Krillion', modeUnlimited: 'Unlimited',
        modeClassicNote: '7 prompts · no shop, jokers or vouchers', modeBalatroNote: '40 prompts · shop every 5 (8 Antes) · jokers, vouchers and rerolls', modeUnlimitedNote: 'Endless prompts · 3 air tanks · no air, instant loss',
        anteLabel: 'Ante {n}', antePrompt: 'Ante {n} · {a}/{b}', anteShop: 'Ante {n}',
        shopReroll: 'Reroll · {n}', shopRerollPoor: 'Not enough Krillibucks to reroll', shopRerollCount: 'Rerolls this shop: {n}',
        shopRerollDone: 'Jokers rerolled · next reroll costs {n}',
        rarityCommon: 'Common', rarityUncommon: 'Uncommon', rarityRare: 'Rare', rarityLegendary: 'Legendary',
        jokerLevel: 'Lv {n}', shopRerollErr: 'You cannot reroll right now.',
        depthCumulative: 'Cumulative depth', depthBest: 'Best depth',
        diveCostNote: 'Next dive today · −{n} Krillibucks', diveCostToast: 'Consecutive dive · −{n} Krillibucks',
        shopRankDeepNow: 'Currently ×{rank} depth', shopCritNow: 'Currently: {crit}% crit',
        errShopLocked: 'The Krillion Shop unlocks at your next rank.', errShopOwned: 'You already own that.', errShopNoOpen: 'No shop is open right now.',
        errShopNotIn: 'That offer is not in this shop.', errShopFull: 'All four joker slots are full. Sell one first.', errShopOrder: 'Buy Respiration in order.',
        errShopPoor: 'Not enough Krillibucks.', errShopVoucher: 'No such voucher.', errShopJoker: 'No such joker.', errShopNotOwned: 'You do not own that joker.',
        errShopNoToday: 'No shop today.',
        crit: 'CRITICAL!', critShort: 'Crit', critNote: 'Critical answer ×1.4 depth', critBadge: 'CRIT ×1.4',
        ballastNote: 'Krillibucks ballast: −{n}% depth',
        exchange: 'Exchange', exchangeRate: '100 Krillibucks = {b}', exchangeBtn: '{a} → {b}', exchangeMax: 'Max',
        exchangeNoRun: 'Start a run to keep your coins', exchangeNotEnough: 'Not enough Krillibucks',
        bucksEarned: 'Krilli Bucks', bucksBase: 'Depth bucks', bucksInterest: 'Cashout interest', bucksBalance: 'Krilli Bucks',
        blub: 'Blub!', treasureLine: 'Ancient treasure +{n} Krilli Bucks', perfectLine: 'Perfect dive +{n} Krilli Bucks',
        none: 'None', noAccessory: 'No accessory', noTrail: 'No trail',
        dived: 'dived', of: 'of', locked: 'missed', noHost: 'The dive is resting. Reload the page and try again.',
        writeFail: 'The sea would not take that answer. Try again.',
        newDay: 'A new day has risen. Today\u2019s sea is on the shelf.',
        timer: 'Time left', krillion: 'One in a Krillion answers',
        rarity: { common: 'Plankton', uncommon: 'Too Clever', schoolar: 'Schooler', rare: 'Rare', legendary: 'Deep Cut', krillion: 'One in a Krillion' },
        levelTag: 'Krillion Lv {n}', levelBadge: 'Krillion Lv {n}', levelLabel: 'Level', levelShort: 'Lv', kp: 'KP', kpGain: '+{n} KP', levelGate: 'Krill Dive unlocks at Player Level 50', interestLine: 'Interest: +{rate} % KP · every {interval} s', interestPaused: 'Sleeping · interest paused', sleeping: 'Sleeping — tap the Krillion to wake',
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
        score: 'DEPTH', promptOf: 'PROMPT {a} OF {b}', practiceChip: 'ENDLESS', quit: 'QUIT',
        soundOn: 'Sound on', soundOff: 'Sound off', gear: 'Settings and krill',
        clockStart: 'CLOCK START', clockHint: 'Start the clock when you are ready.',
        packTitle: 'DIVE PACK', packHint: 'Wager, power-ups, capsules and your ghost race.', packMessage: 'Dive pack message', packActionFailed: 'The dive pack could not do that. Try again.', packNotEnough: 'Not enough Krilli Bucks',
        wagerTitle: 'PRE-DIVE WAGER', wagerLabel: 'Stake Krillibucks', wagerPlace: 'PLACE WAGER', wagerCancel: 'CANCEL WAGER', wagerActive: 'Wager {n} ✦ · potential {p} ✦', wagerSettled: 'Wager settled · stake {n} ✦', wagerPotential: 'Win {n} ✦ if every answer is correct', wagerWholeCent: 'Choose a whole-cent wager', wagerUnavailable: 'The wager opens before the first answer.',
        bagTitle: 'POWER-UP BAG', bagOpen: 'OPEN BAG · {n} ✦', bagReady: 'Bag ready: freeze · skip · double · second chance', bagClosed: 'The bag is closed for this dive.',
        powerupFreeze: 'FREEZE +10 s', powerupSkip: 'SKIP PROMPT', powerupDouble: 'DOUBLE DEPTH ×2', powerupSecondChance: 'SECOND CHANCE', powerupArmed: '{name} armed for this prompt', powerupUsed: 'Used', powerupOne: 'Only one power-up can be armed per dive.',
        capsuleTitle: 'KRILL CAPSULES', capsuleOpen: 'OPEN CAPSULE', capsuleCraft: 'CRAFT · {n} fragments', capsuleReady: 'Capsule ready', capsuleFragments: '{n} fragments', capsuleNext: 'Next capsule: {name}', capsuleDuplicate: 'Duplicate → +2 fragments', capsuleEmpty: 'Finish a dive to earn a capsule', capsuleGot: 'Capsule: {name}',
        ghostTitle: 'GHOST RACE', ghostRecord: 'Personal record {n} m', ghostGap: '{n} m to beat your ghost', ghostAhead: 'Ahead of your ghost!', ghostProgress: '{p}% of your record',
                pack2PassTitle: 'DIVE PASS', pack2PassHint: 'Earn XP by answering and closing dives.', pack2PassLevel: 'Level {n}', pack2PassXp: '{a} / {b} XP', pack2PassMax: 'Dive Pass complete', pack2PassClaim: 'CLAIM', pack2PassClaimed: 'Claimed', pack2PassLocked: 'Locked', pack2PassReward: 'Reward', pack2PassClaimNote: 'Dive Pass level {n} claimed.',
        pack2MapsTitle: 'TREASURE MAPS', pack2MapsPieces: '{n} / 3 map pieces', pack2MapsHint: 'Finish a dive at 250 m or deeper to find a piece.', pack2MapsDig: 'DIG TODAY\'S TREASURE', pack2MapsDug: 'Dug today · back tomorrow', pack2MapsReady: 'Map complete — dig today\'s treasure!', pack2DigNote: 'Treasure dug: +{bucks} ✦ · +{gems} ◆ · +{kp} KP',
        pack2BadgesTitle: 'BADGE WALL', pack2BadgesCount: '{a} / {b} badges', pack2BadgeLocked: '???',
        pack2DeeperBtn: 'GO DEEPER (+{n} prompts)', pack2DeeperActive: 'Deeper dive · {n} extra prompts', pack2DeeperNote: 'Dive extended: +{n} prompts · +{b} ✦',
        dailyDealBadge: 'DAILY DEAL −50 %',
        powerupResult: 'Power-up used: {name}', skipResult: 'Prompt skipped with the power-up', secondChanceResult: 'Second chance rescued the answer', doubleResult: 'Double depth ×2', freezeResult: 'Freeze added +10 s',
        summaryWager: 'Wager payout: +{n} ✦', summaryGolden: 'Golden jackpot: +{n} ✦', summaryCapsule: 'Capsule ready to open',
        clockStarting: 'CLOCK STARTING IN {n}', brand: 'KRILLION UNLIMITED', brandSub: 'THE CLASSIC DIVE',
        beginDescent: '▼ BEGIN DESCENT ▼', bestLine: 'BEST: {n} m', shopBtn: 'SHOP', hud: 'HUD', hudShow: 'Show HUD', hudHide: 'Hide HUD',
        interestSink: '+{n} Krilli Bucks · cashout interest', sinkPts: '+{n} pts', sinkLine: 'sink {n} m',
        tabClassic: 'CLASSIC', tabEndless: 'ENDLESS',
        pass: 'PASS', diveSubmit: 'DIVE', inputPlaceholder: 'Type one answer…',
        hint: '▼ rarer answers sink deeper ▼',
        weirder: 'the weirder your answer, the deeper you go',
        duplicate: 'Duplicate - not accepted', prevAnswer: 'YOUR PREVIOUS ANSWER',
        summaryTitle: 'Dive complete', summaryPractice: 'Out of air',
        summaryDeepest: 'Deepest', summaryTotal: 'Total {n} m',
        playAgain: 'DIVE AGAIN', share: 'SHARE', report: 'REPORT',
        shareCopied: 'Summary copied', reportCopied: 'Report copied', shareFailed: 'Could not copy',
        reportTitle: 'Krill Dive report',
        reward: 'Rewards', promptsToday: 'Today\u2019s prompts', ruler: 'Depth ruler',
        endPractice: 'End practice', prompt: 'Prompt',
        diffVeryEasy: 'VERY EASY', diffEasy: 'EASY', diffMedium: 'MEDIUM', diffHard: 'HARD', diffVeryHard: 'VERY HARD', diffKrillion: 'ONE IN A KRILLION',
        streakLabel: 'Streak', streakChip: '×{mult} streak', streakNext: 'Streak ×{mult}',
        bossLabel: 'Deep Cut', bossTitle: 'DEEP CUT BOSS', bossNote: 'Boss reward: depth ×2 · KP ×2', bossBadge: 'BOSS',
        deepEvent: 'Deep-sea event', eventLine: '{name} — {desc}',
        dailyBonus: 'Daily dive bonus ×2', dailyBonusLine: 'First dive today: Krillibucks ×2 (+{n})',
        achievementsTitle: 'Krillion achievements', achievementUnlocked: 'Achievement unlocked: {name}', achievementProgress: '{a} / {b}',
        collection: 'Collection', collectionTitle: 'Krillion Collection', collectionClose: 'Close',
        collectionAccessories: 'Accessories', collectionFloats: 'Floats', collectionTrails: 'Trails', collectionSkins: 'Skins',
        collectionOwned: 'Owned', collectionLocked: 'Locked', collectionEquip: 'Equip', collectionEquipped: 'Equipped', collectionBuy: 'Buy · {n}',
        collectionPreview: 'Preview', collectionFriends: 'Krill friends',
        collectionNoFriends: 'Reach higher Krillion levels to meet friends.',
        collectionAchLocked: 'Locked', collectionAchDone: 'Unlocked',
        friendsTitle: 'Krill friends', friendsLocked: 'Unlocks at Lv {n}', friendUnlock: 'New friend: {name}!',
        collectionFilter: 'Filter', collectionFilterAll: 'All', collectionFilterSkins: 'Skins', collectionFilterAccessories: 'Accessories',
        collectionFilterTrails: 'Trails', collectionFilterFriends: 'Friends', collectionFilterAchievements: 'Achievements',
        collectionOwnedOnly: 'Owned only', collectionCount: '{a} / {b} owned', collectionTryOn: 'Try on',
        collectionPreviewing: 'Previewing: {name}', collectionResetPreview: 'Equipped', collectionFriendProgress: '{n}%',
        collectionFriendNext: 'Lv {a} → {b}',
        collectionSortLabel: 'Sort', collectionSortCatalog: 'Catalog', collectionSortName: 'Name', collectionSortPrice: 'Price', collectionSortOwned: 'Owned',
        collectionPreviewItem: 'Preview {name}',
        collectionRecord: 'Dive record', collectionRecordBest: 'Best depth', collectionRecordDives: 'Dives', collectionRecordCorrect: 'Correct answers',
        collectionRecordBosses: 'Bosses beaten', collectionRecordLevel: 'Krill level', collectionRecordStreak: 'Streak',
        collectionStats: 'Dive stats', diveRerolls: 'Rerolls done', diveBestReroll: 'Best Reroll Cost', diveFreeRerolls: 'Free Rerolls used', diveHighestCap: 'Highest Interest Cap', diveInterestKp: 'KP earned from interest', diveRunes: 'Dive power-ups used', divePayoutsNormal: 'Normal KP payouts', divePayoutsCritical: 'Critical KP payouts', divePayoutsSuper: 'Super Critical KP payouts', diveNoCap: 'No cap',
        collectionNext: 'Next: {name} · {price}', collectionNextFriend: 'Next friend: {name} · Lv {level}', collectionNextAch: 'Next achievement: {name} · {a} / {b}',
        eventToday: '×{n} today',
        streakPips: 'Streak {n}', eventArt: 'Deep event: {name}', bossCrown: 'Boss',
        collectionEvents: 'Deep events', collectionEventsCount: '{n} events', todayFinds: 'Finds today', streakMax: 'Max streak',
        bossTitleNamed: '{name} BOSS', entryStreak: 'Streak {n} · depth ×{mult}',
        collectionProgress: 'Collection progress', collectionProgressCosmetics: '{a} / {b} cosmetics · {pct}%', collectionProgressAch: 'Achievements {a} / {b}',
        collectionSearch: 'Search collection', collectionSearchClear: 'Clear', collectionSearchEmpty: 'No items match “{q}”.',
        speedFast: '+{n} ⛁ fast!', oceanicLabel: 'Oceanic!', pearlyLabel: 'Pearly!', upDownLabel: 'UP-DOWN +{n} m', zapLabel: 'Eeleckriking! +{xp} XP +{kp} KP',
        setActiveChip: 'Set: {name}', collectionSets: 'Sets', collectionSetActive: 'Active', collectionSetEquipped: 'Equipped', collectionSetInactive: 'Not active',
        reefChip: 'Reef +{p}%', waterLevel: 'Water {p}%', freezeBadge: 'Frozen!',
        goldenBanner: 'GOLDEN DIVE', goldenNote: 'Every Krill Point in this dive counts double.',
        petHint: 'Pet the Krillion', petCount: 'Pets: {n}', lockBugdex: 'Bugdex {n}/24',
        petToast: 'The Krillion loves it! · Pets: {n}'
      },
      es: {
        title: 'En el Océano', sub: 'Un estante nuevo de preguntas cada día. Cuanto más rara sea tu respuesta, más hondo llegas.',
        close: 'Cerrar', dive: 'Bucear en Clásico', resume: 'Seguir en Clásico', divePlain: 'Bucear', resumePlain: 'Seguir', again: 'Volver al estante',
        right: '¡Correcto!', wrong: 'No está en estas aguas.', missed: 'Demasiado lento.',
        answer: 'Tu respuesta', noAnswer: 'sin responder', submit: 'Responder',
        xp: 'XP', gems: 'Gemas del Océano', best: 'Récord de profundidad', today: 'Hoy',
        snowballTitle: 'Bola de nieve de recuerdos', snowballBody: 'Tu inmersión más profunda hasta hoy: {n} m.', snowballEmpty: 'Aún no hay inmersiones registradas.',
        depthBonus: 'Bonus por profundidad', total: 'Inmersión completada', saved: 'Guardado en tu perfil',
        closed: 'Has buceado todas las preguntas de hoy. Vuelve mañana a un mar nuevo.',
        classic: 'Clásico', endless: 'Sin fin',
        classicNote: 'Clásico · inmersiones con reloj, repeticiones sin límite',
        divesToday: 'Inmersiones hoy: {n}', depthNow: 'PROFUNDIDAD {n} m',
        unlimited: 'Sin fin · inmersiones con reloj, sin XP ni gemas',
        unlimitedStart: 'Bucear en Sin fin', finished: 'Sin aire', shop: 'Pieles de krill',
        air: 'Aire', airAria: '{n} de 3 tanques de aire restantes',
        noCatch: 'SIN CAPTURA', passed: 'Pasada', timeUp: 'Se acabó el tiempo',
        noCatchNote: 'Ninguna respuesta cuenta para esta pregunta',
        noCatchBadge: 'Sin captura', airDrop: 'Aire −1 tanque · quedan {n} de 3',
        notAccepted: '«{answer}» no fue aceptada',
        outOfAir: 'Sin aire',
        shopTitle: 'Pieles de krill · paga con Gemas del Océano', equipped: 'Puesto',
        buy: 'Comprar', wear: 'Ponerse', cant: 'no tienes suficientes gemas', cantBucks: 'no tienes suficientes Krilli Bucks',
        errOwned: 'Ya tienes ese krill', errGems: 'No tienes suficientes Gemas del Océano', errNotOwned: 'Todavía no has comprado ese krill', errSkin: 'Esa piel no existe',
        bucks: 'Krilli Bucks', accessories: 'Accesorios', accessoriesTitle: 'Accesorios · paga con Krilli Bucks', trails: 'Estelas', trailsTitle: 'Estelas · paga con Krilli Bucks',
        errBucks: 'No tienes suficientes Krilli Bucks', errOwnedAccessory: 'Ya tienes ese accesorio', errNotOwnedAccessory: 'Todavía no has comprado ese accesorio', errAccessory: 'Ese accesorio no existe',
        errOwnedTrail: 'Ya tienes esa estela', errNotOwnedTrail: 'Todavía no has comprado esa estela', errTrail: 'Esa estela no existe',
        shopKrillionTitle: 'La Tienda del Krill', shopTagline: 'Gasta Krillibucks en vales y comodines. Duran hasta que termine esta inmersión.',
        shopVouchers: 'Vales', shopJokers: 'Comodines', shopBuy: 'Comprar', shopOwned: 'Comprado', shopContinue: 'Continuar',
        shopActive: 'Activos en esta inmersión', shopNoActive: 'Aún no hay vales ni comodines.', shopNothing: 'No hay nada en existencias.',
        shopPrice: '{n} Krillibucks', shopSell: 'Vender +{n}', shopSellAria: 'Vender {name} por {n} Krillibucks',
        shopJokersCount: '{a}/{b} comodines', shopVouchersCount: '{a} vales', shopFull: 'Comodines llenos: vende uno primero',
        shopPoor: 'No hay suficientes Krillibucks', shopLocked: 'La Tienda del Krill se desbloquea en tu próximo rango.',
        shopUnlockNext: 'Se desbloquea en tu próximo rango', shopFaucetReady: 'Grifo listo', shopFaucetAria: 'Abrir el Grifo',
        shopVoucherTag: 'Vale', shopJokerTag: 'Comodín', shopSellNote: 'Se vende por {n} Krillibucks',
        shopStep: 'Tienda tras la pregunta {n}',
        modePick: 'Elige un modo de inmersión', modeClassic: 'Clásico', modeBalatro: 'Krillion estilo Balatro', modeUnlimited: 'Ilimitado',
        modeClassicNote: '7 preguntas · sin tienda, comodines ni vales', modeBalatroNote: '40 preguntas · tienda cada 5 (8 Antes) · comodines, vales y relanzamientos', modeUnlimitedNote: 'Preguntas infinitas · 3 tanques de aire · sin aire, derrota instantánea',
        anteLabel: 'Ante {n}', antePrompt: 'Ante {n} · {a}/{b}', anteShop: 'Ante {n}',
        shopReroll: 'Relanzar · {n}', shopRerollPoor: 'No tienes suficientes Krillibucks para relanzar', shopRerollCount: 'Relanzamientos en esta tienda: {n}',
        shopRerollDone: 'Comodines relanzados · el siguiente cuesta {n}',
        rarityCommon: 'Común', rarityUncommon: 'Poco común', rarityRare: 'Raro', rarityLegendary: 'Legendario',
        jokerLevel: 'Nv {n}', shopRerollErr: 'No se puede relanzar ahora mismo.',
        depthCumulative: 'Profundidad acumulada', depthBest: 'Mejor profundidad',
        diveCostNote: 'Próxima inmersión hoy · −{n} Krillibucks', diveCostToast: 'Inmersión consecutiva · −{n} Krillibucks',
        shopRankDeepNow: 'Actualmente ×{rank} profundidad', shopCritNow: 'Actualmente: {crit}% crítico',
        errShopLocked: 'La Tienda del Krill se desbloquea en tu próximo rango.', errShopOwned: 'Ya tienes eso.', errShopNoOpen: 'Ahora mismo no hay tienda abierta.',
        errShopNotIn: 'Esa oferta no está en esta tienda.', errShopFull: 'Los cuatro huecos de comodín están llenos. Vende uno primero.', errShopOrder: 'Compra Respiration en orden.',
        errShopPoor: 'No hay suficientes Krillibucks.', errShopVoucher: 'Ese vale no existe.', errShopJoker: 'Ese comodín no existe.', errShopNotOwned: 'No tienes ese comodín.',
        errShopNoToday: 'Hoy no hay tienda.',
        crit: '¡CRÍTICO!', critShort: 'Crítico', critNote: 'Respuesta crítica ×1.4 de profundidad', critBadge: 'CRÍT ×1.4',
        ballastNote: 'Lastre de Krillibucks: −{n} % de profundidad',
        exchange: 'Cambiar', exchangeRate: '100 Krillibucks = {b}', exchangeBtn: '{a} → {b}', exchangeMax: 'Máx.',
        exchangeNoRun: 'Empieza una partida para guardar tus monedas', exchangeNotEnough: 'No tienes suficientes Krillibucks',
        bucksEarned: 'Krilli Bucks', bucksBase: 'Bucks por profundidad', bucksInterest: 'Interés al cobrar', bucksBalance: 'Krilli Bucks',
        blub: '¡Blub!', treasureLine: 'Tesoro antiguo +{n} Krilli Bucks', perfectLine: 'Inmersión perfecta +{n} Krilli Bucks',
        none: 'Ninguno', noAccessory: 'Sin accesorio', noTrail: 'Sin estela',
        dived: 'inmersiones', of: 'de', locked: 'fallada', noHost: 'La inmersión está descansando. Recarga la página e inténtalo otra vez.',
        writeFail: 'El mar no aceptó esa respuesta. Inténtalo otra vez.',
        newDay: 'Ha amanecido un día nuevo. El mar de hoy está en el estante.',
        timer: 'Tiempo restante', krillion: 'Respuestas One in a Krillion',
        rarity: { common: 'Plankton', uncommon: 'Too Clever', schoolar: 'Schooler', rare: 'Rare', legendary: 'Deep Cut', krillion: 'One in a Krillion' },
        levelTag: 'Krillion Nv {n}', levelBadge: 'Krillón Nv {n}', levelLabel: 'Nivel', levelShort: 'Nv', kp: 'KP', kpGain: '+{n} KP', levelGate: 'La inmersión de krill se desbloquea en el nivel 50 de jugador', interestLine: 'Interés: +{rate} % KP · cada {interval} s', interestPaused: 'Durmiendo · interés en pausa', sleeping: 'Durmiendo — toca al Krillón para despertarlo',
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
        score: 'PROFUNDIDAD', promptOf: 'PREGUNTA {a} DE {b}', practiceChip: 'SIN FIN', quit: 'SALIR',
        soundOn: 'Sonido activado', soundOff: 'Sonido desactivado', gear: 'Ajustes y krill',
        clockStart: 'INICIAR RELOJ', clockHint: 'Inicia el reloj cuando quieras.',
        packTitle: 'PACK DE INMERSIÓN', packHint: 'Apuesta, power-ups, cápsulas y carrera con tu fantasma.', packMessage: 'Mensaje del pack de inmersión', packActionFailed: 'El pack de inmersión no pudo hacerlo. Inténtalo de nuevo.', packNotEnough: 'No tienes suficientes Krilli Bucks',
        wagerTitle: 'APUESTA PREVIA', wagerLabel: 'Apuesta Krillibucks', wagerPlace: 'APOSTAR', wagerCancel: 'CANCELAR APUESTA', wagerActive: 'Apuesta {n} ✦ · posible {p} ✦', wagerSettled: 'Apuesta resuelta · apuesta {n} ✦', wagerPotential: 'Gana {n} ✦ si aciertas todas', wagerWholeCent: 'Elige una apuesta de céntimo entero', wagerUnavailable: 'La apuesta abre antes de la primera respuesta.',
        bagTitle: 'BOLSA DE POWER-UPS', bagOpen: 'ABRIR BOLSA · {n} ✦', bagReady: 'Bolsa lista: congelar · pasar · doble · segundo intento', bagClosed: 'La bolsa está cerrada en esta inmersión.',
        powerupFreeze: 'CONGELAR +10 s', powerupSkip: 'PASAR PREGUNTA', powerupDouble: 'DOBLE PROFUNDIDAD ×2', powerupSecondChance: 'SEGUNDO INTENTO', powerupArmed: '{name} preparado para esta pregunta', powerupUsed: 'Usado', powerupOne: 'Solo un power-up puede prepararse por inmersión.',
        capsuleTitle: 'CÁPSULAS DE KRILL', capsuleOpen: 'ABRIR CÁPSULA', capsuleCraft: 'CREAR · {n} fragmentos', capsuleReady: 'Cápsula lista', capsuleFragments: '{n} fragmentos', capsuleNext: 'Próxima cápsula: {name}', capsuleDuplicate: 'Duplicado → +2 fragmentos', capsuleEmpty: 'Termina una inmersión para ganar una cápsula', capsuleGot: 'Cápsula: {name}',
        ghostTitle: 'CARRERA FANTASMA', ghostRecord: 'Récord personal {n} m', ghostGap: 'Te faltan {n} m para batir a tu fantasma', ghostAhead: '¡Por delante de tu fantasma!', ghostProgress: '{p}% de tu récord',
                pack2PassTitle: 'PASE DE INMERSIÓN', pack2PassHint: 'Gana XP respondiendo y cerrando inmersiones.', pack2PassLevel: 'Nivel {n}', pack2PassXp: '{a} / {b} XP', pack2PassMax: 'Pase de inmersión completado', pack2PassClaim: 'RECLAMAR', pack2PassClaimed: 'Reclamado', pack2PassLocked: 'Bloqueado', pack2PassReward: 'Recompensa', pack2PassClaimNote: 'Nivel {n} del pase de inmersión reclamado.',
        pack2MapsTitle: 'MAPAS DEL TESORO', pack2MapsPieces: '{n} / 3 piezas del mapa', pack2MapsHint: 'Termina una inmersión a 250 m o más para encontrar una pieza.', pack2MapsDig: 'EXCAVAR EL TESORO DE HOY', pack2MapsDug: 'Excavado hoy · vuelve mañana', pack2MapsReady: '¡Mapa completo: excava el tesoro de hoy!', pack2DigNote: 'Tesoro excavado: +{bucks} ✦ · +{gems} ◆ · +{kp} KP',
        pack2BadgesTitle: 'MURO DE INSIGNIAS', pack2BadgesCount: '{a} / {b} insignias', pack2BadgeLocked: '???',
        pack2DeeperBtn: '¿MÁS PROFUNDO? (+{n} preguntas)', pack2DeeperActive: 'Inmersión más profunda · {n} preguntas extra', pack2DeeperNote: 'Inmersión ampliada: +{n} preguntas · +{b} ✦',
        dailyDealBadge: 'OFERTA DEL DÍA −50 %',
        powerupResult: 'Power-up usado: {name}', skipResult: 'Pregunta pasada con el power-up', secondChanceResult: 'El segundo intento salvó la respuesta', doubleResult: 'Profundidad doble ×2', freezeResult: 'Congelación añadida +10 s',
        summaryWager: 'Pago de la apuesta: +{n} ✦', summaryGolden: 'Jackpot dorado: +{n} ✦', summaryCapsule: 'Cápsula lista para abrir',
        clockStarting: 'RELOJ EMPIEZA EN {n}', brand: 'KRILLION UNLIMITED', brandSub: 'LA INMERSIÓN CLÁSICA',
        beginDescent: '▼ EMPEZAR DESCENSO ▼', bestLine: 'MEJOR: {n} m', shopBtn: 'TIENDA', hud: 'HUD', hudShow: 'Mostrar HUD', hudHide: 'Ocultar HUD',
        interestSink: '+{n} Krilli Bucks · interés al cobrar', sinkPts: '+{n} pts', sinkLine: 'hunde {n} m',
        tabClassic: 'CLÁSICO', tabEndless: 'SIN FIN',
        pass: 'PASAR', diveSubmit: 'BUCEAR', inputPlaceholder: 'Escribe una respuesta…',
        hint: '▼ las respuestas más raras bajan más hondo ▼',
        weirder: 'cuanto más rara sea tu respuesta, más hondo llegas',
        duplicate: 'Duplicada: no aceptada', prevAnswer: 'TU RESPUESTA ANTERIOR',
        summaryTitle: 'Inmersión completada', summaryPractice: 'Sin aire',
        summaryDeepest: 'Más profundo', summaryTotal: 'Total {n} m',
        playAgain: 'BUCEAR OTRA VEZ', share: 'COMPARTIR', report: 'INFORME',
        shareCopied: 'Resumen copiado', reportCopied: 'Informe copiado', shareFailed: 'No se pudo copiar',
        reportTitle: 'Informe de inmersión Krill',
        reward: 'Recompensas', promptsToday: 'Preguntas de hoy', ruler: 'Regla de profundidad',
        endPractice: 'Terminar Sin fin', prompt: 'Pregunta',
        diffVeryEasy: 'MUY FÁCIL', diffEasy: 'FÁCIL', diffMedium: 'MEDIA', diffHard: 'DIFÍCIL', diffVeryHard: 'MUY DIFÍCIL', diffKrillion: 'UNA ENTRE UN KRILLÓN',
        streakLabel: 'Racha', streakChip: 'racha ×{mult}', streakNext: 'Racha ×{mult}',
        bossLabel: 'Deep Cut', bossTitle: 'JEFE DEEP CUT', bossNote: 'Recompensa de jefe: profundidad ×2 · KP ×2', bossBadge: 'JEFE',
        deepEvent: 'Evento del fondo marino', eventLine: '{name} — {desc}',
        dailyBonus: 'Bonus diario de inmersión ×2', dailyBonusLine: 'Primera inmersión de hoy: Krillibucks ×2 (+{n})',
        achievementsTitle: 'Logros de Krillion', achievementUnlocked: 'Logro desbloqueado: {name}', achievementProgress: '{a} / {b}',
        collection: 'Colección', collectionTitle: 'Colección de Krillion', collectionClose: 'Cerrar',
        collectionAccessories: 'Accesorios', collectionFloats: 'Flotadores', collectionTrails: 'Estelas', collectionSkins: 'Pieles',
        collectionOwned: 'Comprado', collectionLocked: 'Bloqueado', collectionEquip: 'Equipar', collectionEquipped: 'Equipado', collectionBuy: 'Comprar · {n}',
        collectionPreview: 'Vista previa', collectionFriends: 'Amigos del krill',
        collectionNoFriends: 'Alcanza niveles más altos de Krillion para conocer amigos.',
        collectionAchLocked: 'Bloqueado', collectionAchDone: 'Desbloqueado',
        friendsTitle: 'Amigos del krill', friendsLocked: 'Se desbloquea en Nv {n}', friendUnlock: '¡Nuevo amigo: {name}!',
        collectionFilter: 'Filtrar', collectionFilterAll: 'Todo', collectionFilterSkins: 'Pieles', collectionFilterAccessories: 'Accesorios',
        collectionFilterTrails: 'Estelas', collectionFilterFriends: 'Amigos', collectionFilterAchievements: 'Logros',
        collectionOwnedOnly: 'Solo comprados', collectionCount: '{a} / {b} comprados', collectionTryOn: 'Probar',
        collectionPreviewing: 'Viendo: {name}', collectionResetPreview: 'Equipado', collectionFriendProgress: '{n}%',
        collectionFriendNext: 'Nv {a} → {b}',
        collectionSortLabel: 'Ordenar', collectionSortCatalog: 'Catálogo', collectionSortName: 'Nombre', collectionSortPrice: 'Precio', collectionSortOwned: 'Comprados',
        collectionPreviewItem: 'Vista previa de {name}',
        collectionRecord: 'Registro de inmersiones', collectionRecordBest: 'Mejor profundidad', collectionRecordDives: 'Inmersiones', collectionRecordCorrect: 'Aciertos',
        collectionRecordBosses: 'Jefes vencidos', collectionRecordLevel: 'Nivel de Krill', collectionRecordStreak: 'Racha',
        collectionStats: 'Estadísticas de inmersión', diveRerolls: 'Rerolls hechos', diveBestReroll: 'Mejor coste de reroll', diveFreeRerolls: 'Rerolls gratis usados', diveHighestCap: 'Tope de interés más alto', diveInterestKp: 'KP ganado por interés', diveRunes: 'Power-ups de inmersión usados', divePayoutsNormal: 'Pagos normales de KP', divePayoutsCritical: 'Pagos críticos de KP', divePayoutsSuper: 'Pagos supercríticos de KP', diveNoCap: 'Sin tope',
        collectionNext: 'Siguiente: {name} · {price}', collectionNextFriend: 'Próximo amigo: {name} · Nv {level}', collectionNextAch: 'Próximo logro: {name} · {a} / {b}',
        eventToday: '×{n} hoy',
        streakPips: 'Racha {n}', eventArt: 'Evento profundo: {name}', bossCrown: 'Jefe',
        collectionEvents: 'Eventos profundos', collectionEventsCount: '{n} eventos', todayFinds: 'Hallazgos de hoy', streakMax: 'Racha máxima',
        bossTitleNamed: 'JEFE {name}', entryStreak: 'Racha {n} · profundidad ×{mult}',
        collectionProgress: 'Progreso de la colección', collectionProgressCosmetics: '{a} / {b} cosméticos · {pct} %', collectionProgressAch: 'Logros {a} / {b}',
        collectionSearch: 'Buscar en la colección', collectionSearchClear: 'Limpiar', collectionSearchEmpty: 'Ningún objeto coincide con «{q}».',
        speedFast: '+{n} ⛁ ¡rápido!', oceanicLabel: '¡Oceánico!', pearlyLabel: '¡Perlado!', upDownLabel: 'UP-DOWN +{n} m', zapLabel: '¡Eeleckriking! +{xp} XP +{kp} KP',
        setActiveChip: 'Conjunto: {name}', collectionSets: 'Conjuntos', collectionSetActive: 'Activo', collectionSetEquipped: 'Equipado', collectionSetInactive: 'Inactivo',
        reefChip: 'Arrecife +{p}%', waterLevel: 'Agua {p}%', freezeBadge: '¡Congelado!',
        goldenBanner: 'INMERSIÓN DORADA', goldenNote: 'Cada Krill Point de esta inmersión cuenta doble.',
        petHint: 'Acariciar al Krillion', petCount: 'Mimos: {n}', lockBugdex: 'Bichodex {n}/24',
        petToast: '¡Al Krillion le encanta! · Mimos: {n}'
      },
      fr: {
        title: 'Dans l’Océan', sub: 'Une nouvelle étagère de questions chaque jour. Plus ta réponse est rare, plus tu descends.',
        close: 'Fermer', dive: 'Plonger en Classique', resume: 'Continuer en Classique', divePlain: 'Plonger', resumePlain: 'Continuer', again: 'Retour à l’étagère',
        right: 'Bravo !', wrong: 'Pas dans ces eaux.', missed: 'Trop lent.',
        answer: 'Ta réponse', noAnswer: 'sans réponse', submit: 'Répondre',
        xp: 'XP', gems: 'Gemmes de l’Océan', best: 'Meilleure profondeur', today: 'Aujourd’hui',
        snowballTitle: 'Boule de neige des souvenirs', snowballBody: 'Ta plus profonde plongée jusqu’ici : {n} m.', snowballEmpty: 'Aucune plongée enregistrée pour le moment.',
        depthBonus: 'Bonus de profondeur', total: 'Plongée terminée', saved: 'Sauvegardé dans ton profil',
        closed: 'Toutes les questions du jour sont plongées. Reviens demain pour une mer nouvelle.',
        classic: 'Classique', endless: 'Sans fin',
        classicNote: 'Classique · plongées chronométrées, rejouables sans limite',
        divesToday: 'Plongées aujourd’hui : {n}', depthNow: 'PROFONDEUR {n} m',
        unlimited: 'Sans fin · plongées chronométrées, sans XP ni gemmes',
        unlimitedStart: 'Plonger en Sans fin', finished: 'Plus d’air', shop: 'Peaux de krill',
        air: 'Air', airAria: '{n} réservoirs d’air sur 3 restants',
        noCatch: 'PAS DE PRISE', passed: 'Passé', timeUp: 'Temps écoulé',
        noCatchNote: 'Aucune réponse comptée pour cette question',
        noCatchBadge: 'Pas de prise', airDrop: 'Air −1 réservoir · {n} sur 3 restants',
        notAccepted: '« {answer} » n’a pas été acceptée',
        outOfAir: 'Plus d’air',
        shopTitle: 'Peaux de krill · paie en Gemmes de l’Océan', equipped: 'Porté',
        buy: 'Acheter', wear: 'Porter', cant: 'pas assez de gemmes', cantBucks: 'pas assez de Krilli Bucks',
        errOwned: 'Tu possèdes déjà ce krill', errGems: 'Pas assez de Gemmes de l’Océan', errNotOwned: 'Tu n’as pas encore acheté ce krill', errSkin: 'Cette peau n’existe pas',
        bucks: 'Krilli Bucks', accessories: 'Accessoires', accessoriesTitle: 'Accessoires · paie en Krilli Bucks', trails: 'Traînées', trailsTitle: 'Traînées · paie en Krilli Bucks',
        errBucks: 'Pas assez de Krilli Bucks', errOwnedAccessory: 'Tu possèdes déjà cet accessoire', errNotOwnedAccessory: 'Tu n’as pas encore acheté cet accessoire', errAccessory: 'Cet accessoire n’existe pas',
        errOwnedTrail: 'Tu possèdes déjà cette traînée', errNotOwnedTrail: 'Tu n’as pas encore acheté cette traînée', errTrail: 'Cette traînée n’existe pas',
        shopKrillionTitle: 'La Boutique du Krill', shopTagline: 'Dépense des Krillibucks en bons et jokers. Ils durent jusqu’à la fin de cette plongée.',
        shopVouchers: 'Bons', shopJokers: 'Jokers', shopBuy: 'Acheter', shopOwned: 'Acheté', shopContinue: 'Continuer',
        shopActive: 'Actifs cette plongée', shopNoActive: 'Pas encore de bons ni de jokers.', shopNothing: 'Rien en stock.',
        shopPrice: '{n} Krillibucks', shopSell: 'Vendre +{n}', shopSellAria: 'Vendre {name} pour {n} Krillibucks',
        shopJokersCount: '{a}/{b} jokers', shopVouchersCount: '{a} bons', shopFull: 'Jokers pleins — vends-en un d’abord',
        shopPoor: 'Pas assez de Krillibucks', shopLocked: 'La Boutique du Krill se débloque à ton prochain rang.',
        shopUnlockNext: 'Se débloque à ton prochain rang', shopFaucetReady: 'Robinet prêt', shopFaucetAria: 'Ouvrir le Robinet',
        shopVoucherTag: 'Bon', shopJokerTag: 'Joker', shopSellNote: 'Se vend {n} Krillibucks',
        shopStep: 'Boutique après la question {n}',
        modePick: 'Choisis un mode de plongée', modeClassic: 'Classique', modeBalatro: 'Krillion façon Balatro', modeUnlimited: 'Illimité',
        modeClassicNote: '7 questions · sans boutique, jokers ni bons', modeBalatroNote: '40 questions · boutique toutes les 5 (8 Antes) · jokers, bons et relances', modeUnlimitedNote: 'Questions infinies · 3 réservoirs d’air · plus d’air, défaite instantanée',
        anteLabel: 'Ante {n}', antePrompt: 'Ante {n} · {a}/{b}', anteShop: 'Ante {n}',
        shopReroll: 'Relancer · {n}', shopRerollPoor: 'Pas assez de Krillibucks pour relancer', shopRerollCount: 'Relances dans cette boutique : {n}',
        shopRerollDone: 'Jokers relancés · la prochaine relance coûte {n}',
        rarityCommon: 'Commun', rarityUncommon: 'Peu commun', rarityRare: 'Rare', rarityLegendary: 'Légendaire',
        jokerLevel: 'Nv {n}', shopRerollErr: 'Impossible de relancer pour le moment.',
        depthCumulative: 'Profondeur cumulée', depthBest: 'Meilleure profondeur',
        diveCostNote: 'Prochaine plongée aujourd’hui · −{n} Krillibucks', diveCostToast: 'Plongée consécutive · −{n} Krillibucks',
        shopRankDeepNow: 'Actuellement ×{rank} profondeur', shopCritNow: 'Actuellement : {crit}% critique',
        errShopLocked: 'La Boutique du Krill se débloque à ton prochain rang.', errShopOwned: 'Tu possèdes déjà cela.', errShopNoOpen: 'Aucune boutique n’est ouverte en ce moment.',
        errShopNotIn: 'Cette offre n’est pas dans cette boutique.', errShopFull: 'Les quatre emplacements de joker sont pleins. Vends-en un d’abord.', errShopOrder: 'Achète Respiration dans l’ordre.',
        errShopPoor: 'Pas assez de Krillibucks.', errShopVoucher: 'Ce bon n’existe pas.', errShopJoker: 'Ce joker n’existe pas.', errShopNotOwned: 'Tu ne possèdes pas ce joker.',
        errShopNoToday: 'Pas de boutique aujourd’hui.',
        crit: 'CRITIQUE !', critShort: 'Critique', critNote: 'Réponse critique ×1.4 de profondeur', critBadge: 'CRIT ×1.4',
        ballastNote: 'Lest de Krillibucks : −{n} % de profondeur',
        exchange: 'Échanger', exchangeRate: '100 Krillibucks = {b}', exchangeBtn: '{a} → {b}', exchangeMax: 'Max',
        exchangeNoRun: 'Commence une partie pour garder tes pièces', exchangeNotEnough: 'Pas assez de Krillibucks',
        bucksEarned: 'Krilli Bucks', bucksBase: 'Bucks de profondeur', bucksInterest: 'Intérêts au retrait', bucksBalance: 'Krilli Bucks',
        blub: 'Blub !', treasureLine: 'Trésor ancien +{n} Krilli Bucks', perfectLine: 'Plongée parfaite +{n} Krilli Bucks',
        none: 'Aucun', noAccessory: 'Sans accessoire', noTrail: 'Sans traînée',
        dived: 'plongées', of: 'sur', locked: 'ratée', noHost: 'La plongée se repose. Recharge la page et réessaie.',
        writeFail: 'La mer n’a pas pris cette réponse. Réessaie.',
        newDay: 'Un nouveau jour s’est levé. La mer du jour est sur l’étagère.',
        timer: 'Temps restant', krillion: 'Réponses One in a Krillion',
        rarity: { common: 'Plankton', uncommon: 'Too Clever', schoolar: 'Schooler', rare: 'Rare', legendary: 'Deep Cut', krillion: 'One in a Krillion' },
        levelTag: 'Krillion Niv. {n}', levelBadge: 'Krillion Niv. {n}', levelLabel: 'Niveau', levelShort: 'Niv.', kp: 'KP', kpGain: '+{n} KP', levelGate: 'La plongée de krill se débloque au niveau 50 de joueur', interestLine: 'Intérêts : +{rate} % KP · toutes les {interval} s', interestPaused: 'Endormi · intérêts en pause', sleeping: 'Endormi — touche le Krillion pour le réveiller',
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
        score: 'PROFONDEUR', promptOf: 'QUESTION {a} SUR {b}', practiceChip: 'SANS FIN', quit: 'QUITTER',
        soundOn: 'Son activé', soundOff: 'Son désactivé', gear: 'Réglages et krill',
        clockStart: 'DÉMARRER LE CHRONO', clockHint: 'Lance le chrono quand tu veux.',
        packTitle: 'PACK DE PLONGÉE', packHint: 'Pari, power-ups, capsules et course avec ton fantôme.', packMessage: 'Message du pack de plongée', packActionFailed: 'Le pack de plongée n’a pas pu le faire. Réessaie.', packNotEnough: 'Pas assez de Krilli Bucks',
        wagerTitle: 'PARI AVANT PLONGÉE', wagerLabel: 'Miser des Krillibucks', wagerPlace: 'FAIRE LE PARI', wagerCancel: 'ANNULER LE PARI', wagerActive: 'Pari {n} ✦ · gain possible {p} ✦', wagerSettled: 'Pari réglé · mise {n} ✦', wagerPotential: 'Gagne {n} ✦ si toutes les réponses sont justes', wagerWholeCent: 'Choisis un pari en centime entier', wagerUnavailable: 'Le pari s’ouvre avant la première réponse.',
        bagTitle: 'SAC DE POWER-UPS', bagOpen: 'OUVRIR LE SAC · {n} ✦', bagReady: 'Sac prêt : freeze · skip · double · deuxième chance', bagClosed: 'Le sac est fermé pour cette plongée.',
        powerupFreeze: 'FREEZE +10 s', powerupSkip: 'PASSER LA QUESTION', powerupDouble: 'DOUBLE PROFONDEUR ×2', powerupSecondChance: 'DEUXIÈME CHANCE', powerupArmed: '{name} prêt pour cette question', powerupUsed: 'Utilisé', powerupOne: 'Un seul power-up peut être préparé par plongée.',
        capsuleTitle: 'CAPSULES DE KRILL', capsuleOpen: 'OUVRIR LA CAPSULE', capsuleCraft: 'FABRIQUER · {n} fragments', capsuleReady: 'Capsule prête', capsuleFragments: '{n} fragments', capsuleNext: 'Capsule suivante : {name}', capsuleDuplicate: 'Doublon → +2 fragments', capsuleEmpty: 'Termine une plongée pour gagner une capsule', capsuleGot: 'Capsule : {name}',
        ghostTitle: 'COURSE FANTÔME', ghostRecord: 'Record personnel {n} m', ghostGap: '{n} m pour battre ton fantôme', ghostAhead: 'Devant ton fantôme !', ghostProgress: '{p}% de ton record',
                pack2PassTitle: 'PASSE DE PLONGÉE', pack2PassHint: 'Gagne de l’XP en répondant et en terminant des plongées.', pack2PassLevel: 'Niveau {n}', pack2PassXp: '{a} / {b} XP', pack2PassMax: 'Passe de plongée terminé', pack2PassClaim: 'RÉCUPÉRER', pack2PassClaimed: 'Récupéré', pack2PassLocked: 'Verrouillé', pack2PassReward: 'Récompense', pack2PassClaimNote: 'Niveau {n} du passe de plongée récupéré.',
        pack2MapsTitle: 'CARTES AU TRÉSOR', pack2MapsPieces: '{n} / 3 morceaux de carte', pack2MapsHint: 'Termine une plongée à 250 m ou plus pour trouver un morceau.', pack2MapsDig: 'CREUSER LE TRÉSOR DU JOUR', pack2MapsDug: 'Creusé aujourd’hui · reviens demain', pack2MapsReady: 'Carte complète : creuse le trésor du jour !', pack2DigNote: 'Trésor creusé : +{bucks} ✦ · +{gems} ◆ · +{kp} KP',
        pack2BadgesTitle: 'MUR DE BADGES', pack2BadgesCount: '{a} / {b} badges', pack2BadgeLocked: '???',
        pack2DeeperBtn: 'PLUS PROFOND ? (+{n} questions)', pack2DeeperActive: 'Plongée plus profonde · {n} questions en plus', pack2DeeperNote: 'Plongée prolongée : +{n} questions · +{b} ✦',
        dailyDealBadge: 'OFFRE DU JOUR −50 %',
        powerupResult: 'Power-up utilisé : {name}', skipResult: 'Question passée avec le power-up', secondChanceResult: 'La deuxième chance a sauvé la réponse', doubleResult: 'Profondeur double ×2', freezeResult: 'Freeze ajouté +10 s',
        summaryWager: 'Gain du pari : +{n} ✦', summaryGolden: 'Jackpot doré : +{n} ✦', summaryCapsule: 'Capsule prête à ouvrir',
        clockStarting: 'CHRONO DANS {n}', brand: 'KRILLION UNLIMITED', brandSub: 'LA PLONGÉE CLASSIQUE',
        beginDescent: '▼ COMMENCER LA DESCENTE ▼', bestLine: 'MEILLEUR : {n} m', shopBtn: 'BOUTIQUE', hud: 'HUD', hudShow: 'Afficher le HUD', hudHide: 'Masquer le HUD',
        interestSink: '+{n} Krilli Bucks · intérêts au retrait', sinkPts: '+{n} pts', sinkLine: 'plonge {n} m',
        tabClassic: 'CLASSIQUE', tabEndless: 'SANS FIN',
        pass: 'PASSER', diveSubmit: 'PLONGER', inputPlaceholder: 'Écris une réponse…',
        hint: '▼ plus la réponse est rare, plus tu descends ▼',
        weirder: 'plus ta réponse est étrange, plus tu descends profond',
        duplicate: 'Doublon : refusé', prevAnswer: 'TA RÉPONSE PRÉCÉDENTE',
        summaryTitle: 'Plongée terminée', summaryPractice: 'Plus d’air',
        summaryDeepest: 'Plus profond', summaryTotal: 'Total {n} m',
        playAgain: 'REPLONGER', share: 'PARTAGER', report: 'RAPPORT',
        shareCopied: 'Résumé copié', reportCopied: 'Rapport copié', shareFailed: 'Copie impossible',
        reportTitle: 'Rapport de plongée Krill',
        reward: 'Récompenses', promptsToday: 'Questions du jour', ruler: 'Règle de profondeur',
        endPractice: 'Terminer Sans fin', prompt: 'Question',
        diffVeryEasy: 'TRÈS FACILE', diffEasy: 'FACILE', diffMedium: 'MOYEN', diffHard: 'DIFFICILE', diffVeryHard: 'TRÈS DIFFICILE', diffKrillion: 'UNE SUR UN KRILLION',
        streakLabel: 'Série', streakChip: 'série ×{mult}', streakNext: 'Série ×{mult}',
        bossLabel: 'Deep Cut', bossTitle: 'BOSS DEEP CUT', bossNote: 'Récompense de boss : profondeur ×2 · KP ×2', bossBadge: 'BOSS',
        deepEvent: 'Événement des profondeurs', eventLine: '{name} — {desc}',
        dailyBonus: 'Bonus quotidien de plongée ×2', dailyBonusLine: 'Première plongée du jour : Krillibucks ×2 (+{n})',
        achievementsTitle: 'Succès de Krillion', achievementUnlocked: 'Succès débloqué : {name}', achievementProgress: '{a} / {b}',
        collection: 'Collection', collectionTitle: 'Collection de Krillion', collectionClose: 'Fermer',
        collectionAccessories: 'Accessoires', collectionFloats: 'Flotteurs', collectionTrails: 'Traînées', collectionSkins: 'Peaux',
        collectionOwned: 'Possédé', collectionLocked: 'Verrouillé', collectionEquip: 'Équiper', collectionEquipped: 'Équipé', collectionBuy: 'Acheter · {n}',
        collectionPreview: 'Aperçu', collectionFriends: 'Amis du krill',
        collectionNoFriends: 'Atteins des niveaux plus hauts de Krillion pour rencontrer des amis.',
        collectionAchLocked: 'Verrouillé', collectionAchDone: 'Débloqué',
        friendsTitle: 'Amis du krill', friendsLocked: 'Se débloque au Niv. {n}', friendUnlock: 'Nouvel ami : {name} !',
        collectionFilter: 'Filtrer', collectionFilterAll: 'Tout', collectionFilterSkins: 'Peaux', collectionFilterAccessories: 'Accessoires',
        collectionFilterTrails: 'Traînées', collectionFilterFriends: 'Amis', collectionFilterAchievements: 'Succès',
        collectionOwnedOnly: 'Possédés', collectionCount: '{a} / {b} possédés', collectionTryOn: 'Essayer',
        collectionPreviewing: 'Aperçu : {name}', collectionResetPreview: 'Équipé', collectionFriendProgress: '{n} %',
        collectionFriendNext: 'Niv. {a} → {b}',
        collectionSortLabel: 'Trier', collectionSortCatalog: 'Catalogue', collectionSortName: 'Nom', collectionSortPrice: 'Prix', collectionSortOwned: 'Possédés',
        collectionPreviewItem: 'Aperçu de {name}',
        collectionRecord: 'Carnet de plongée', collectionRecordBest: 'Meilleure profondeur', collectionRecordDives: 'Plongées', collectionRecordCorrect: 'Bonnes réponses',
        collectionRecordBosses: 'Boss vaincus', collectionRecordLevel: 'Niveau de Krill', collectionRecordStreak: 'Série',
        collectionStats: 'Statistiques de plongée', diveRerolls: 'Rerolls effectués', diveBestReroll: 'Meilleur coût de reroll', diveFreeRerolls: 'Rerolls gratuits utilisés', diveHighestCap: 'Plafond d’intérêt le plus élevé', diveInterestKp: 'KP gagnés par intérêt', diveRunes: 'Power-ups de plongée utilisés', divePayoutsNormal: 'Paiements normaux de KP', divePayoutsCritical: 'Paiements critiques de KP', divePayoutsSuper: 'Paiements super critiques de KP', diveNoCap: 'Sans plafond',
        collectionNext: 'Suivant : {name} · {price}', collectionNextFriend: 'Ami suivant : {name} · Nv {level}', collectionNextAch: 'Succès suivant : {name} · {a} / {b}',
        eventToday: '×{n} aujourd’hui',
        streakPips: 'Série {n}', eventArt: 'Événement profond : {name}', bossCrown: 'Boss',
        collectionEvents: 'Événements profonds', collectionEventsCount: '{n} événements', todayFinds: 'Trouvailles du jour', streakMax: 'Série max',
        bossTitleNamed: 'BOSS {name}', entryStreak: 'Série {n} · profondeur ×{mult}',
        collectionProgress: 'Progression de la collection', collectionProgressCosmetics: '{a} / {b} cosmétiques · {pct} %', collectionProgressAch: 'Succès {a} / {b}',
        collectionSearch: 'Rechercher dans la collection', collectionSearchClear: 'Effacer', collectionSearchEmpty: 'Aucun objet ne correspond à « {q} ».',
        speedFast: '+{n} ⛁ rapide !', oceanicLabel: 'Océanique !', pearlyLabel: 'Nacré !', upDownLabel: 'UP-DOWN +{n} m', zapLabel: 'Eeleckriking ! +{xp} XP +{kp} KP',
        setActiveChip: 'Ensemble : {name}', collectionSets: 'Ensembles', collectionSetActive: 'Actif', collectionSetEquipped: 'Équipé', collectionSetInactive: 'Inactif',
        reefChip: 'Récif +{p}%', waterLevel: 'Eau {p}%', freezeBadge: 'Gelé !',
        goldenBanner: 'PLONGÉE DORÉE', goldenNote: 'Chaque Krill Point de cette plongée compte double.',
        petHint: 'Câliner le Krillion', petCount: 'Câlins : {n}', lockBugdex: 'Bugdex {n}/24',
        petToast: 'Le Krillion adore ! · Câlins : {n}'
      }
    };
    Object.assign(T['en-US'], {
      skillsBtn: 'Skill Tree', skillsTitle: 'Krill Skill Tree', skillsClose: 'Close skill tree',
      skillsAvailable: '{n} KP available', skillsSpent: '{n} KP spent', skillsRespec: 'Respec · refund {n} KP',
      skillsRespecDone: 'Skills reset · {n} KP refunded', skillsBought: '{name} · level {n}',
      skillsLocked: 'Locked', skillsAvailableState: 'Available', skillsOwned: 'Owned', skillsMax: 'Max',
      skillsCost: '{n} KP', skillsLevel: 'Lv {n}/{max}', skillsPrereq: 'Unlock the previous tier in this branch first',
      skillsNoKp: 'Not enough KP', skillsErr: 'That skill cannot be bought yet.',
      skillsZoomIn: 'Zoom in', skillsZoomOut: 'Zoom out', skillsZoomReset: 'Reset view',
      skillsFullscreen: 'Fullscreen', skillsExitFullscreen: 'Close fullscreen', skillsBackToPanel: 'Back to panel',
      skillsTreeControls: 'Tree view controls', skillsPoints: 'pts',
      skillsBuy: 'Buy', skillsSelectHint: 'Tap a node to read its effect and cost.', skillsTier: 'Tier',
      codexBtn: 'Pattern Codex', codexTitle: 'Pattern Codex', codexClose: 'Close codex',
      codexFeatured: 'Featured today: {name}', codexTell: 'Tell', codexBonus: 'Featured pattern: +15% depth and +1 KP.',
      codexLocked: 'Reach 1,500 m to activate pattern bonuses.', codexZones: 'Depth zones', codexZoneLocked: 'Locked until {n} m',
      codexHazard: 'Hazard', codexReward: 'Reward', codexPrompt: 'Zone prompt', codexNone: 'None',
      scenesBtn: 'Scenes', scenesTitle: 'Dive Scenes', scenesClose: 'Close scenes', scenesAuto: 'Auto · zone scene',
      scenesUse: 'Use', scenesSelected: 'Selected', scenesLockedDepth: 'Unlocks at {n} m', scenesLockedSkill: 'Unlocks from the skill tree',
      dailyTitle: 'Daily Streak', dailyCount: 'Day {n} · best {b}', dailyNext: 'Next reward in {n} day(s)',
      dailyClaim: 'Claim +{kp} KP · +{gems} gems · +{bucks} bucks', dailyClaimed: 'Reward claimed', dailyNone: 'No reward ready yet',
      dailyClaimOk: 'Daily reward: +{kp} KP · +{gems} gems · +{bucks} Krillibucks', dailyClaimWait: 'Finish today’s dive to claim.',
      dailyClaimErr: 'That reward cannot be claimed yet.',
      comboBroken: 'Combo broken!', perfectDive: 'Perfect dive!', zoneNow: 'Zone: {name}', hazardNow: 'Hazard: {name}',
      patternNow: 'Pattern: {name}', patternFeaturedNow: 'Featured pattern: {name}',
      zonePromptBonus: 'Zone prompt! +1 KP and +5% depth', patternBonusHit: 'Pattern bonus! +15% depth and +1 KP',
      sceneLabel: 'Scene: {name}', dailyStreakShort: 'Daily streak {n}', zoneRewardLine: 'Reward: {desc}', zoneLockedLine: 'Locked',
      entryToday: 'Today: {today} m · Record: {best} m', recordBrokenLine: 'NEW RECORD! {n} m', recordFlash: 'NEW RECORD!', recordGap: '{n} m from your record', soCloseTitle: 'So close!', soCloseRecord: '{n} m short of your best', soCloseLetters: 'letters missing: {n} · {pattern}', soCloseNearStreak: '{n} away from your {goal}-streak', soCloseNearMission: '{n} away from “{mission}”', soCloseAgain: 'Re-dive', soCloseHint: 'One more dive?', shieldLabel: 'Shield ×1', shieldDesc: 'Krillion’s shield blocks 1 sea urchin. It returns at the start of every dive.', shieldBlocked: 'Shield blocked the urchin!', mascotAria: 'Krillion, your dive buddy', mascotAura: 'Aura',
      milestoneNext: 'Next milestone: {depth} m · +{bucks} Krillibucks', milestoneKpNote: ' · +{kp} KP', milestoneDone: 'All depth milestones reached',
      milestoneNote: '{depth} m milestone · +{bucks} Krillibucks', milestoneKpLine: ' · +{kp} KP', milestoneBurst: 'MILESTONE {depth} m!',
      quickNote: 'Quick! +{kp} KP', quickBadge: 'QUICK!',
      dropChest: 'Chest! +{bucks} Krillibucks', dropGems: 'Gem drop! +{gems} gems',
      jackpotLine: 'ONE IN A KRILLION JACKPOT! +{bucks} Krillibucks · +{gems} gems · +{kp} KP', jackpotBadge: 'JACKPOT!',
      missionsTitle: 'Daily missions', missionProgress: '{a}/{b}', missionClaimBtn: 'Claim +{kp} KP · +{bucks} Krillibucks', missionClaimed: 'Claimed', missionDone: 'Done',
      missionClaimOk: 'Mission reward: +{kp} KP · +{bucks} Krillibucks', missionClaimErr: 'That mission is not ready to claim.',
      comebackNow: 'Comeback boost: +{pct}% depth · {mins} min left', comebackLine: 'Next dive: +{pct}% depth for {mins} min', comebackHit: 'Comeback boost! +{pct}% depth',
      comboPop: 'COMBO ×{mult}!', endLoot: 'Rare drops this dive: {n}', endMilestones: 'Milestones: +{bucks} Krillibucks · +{kp} KP'
    });
    Object.assign(T.es, {
      skillsBtn: 'Árbol de habilidades', skillsTitle: 'Árbol de habilidades Krill', skillsClose: 'Cerrar árbol de habilidades',
      skillsAvailable: '{n} KP disponibles', skillsSpent: '{n} KP gastados', skillsRespec: 'Reiniciar · devolver {n} KP',
      skillsRespecDone: 'Habilidades reiniciadas · {n} KP devueltos', skillsBought: '{name} · nivel {n}',
      skillsLocked: 'Bloqueada', skillsAvailableState: 'Disponible', skillsOwned: 'Comprada', skillsMax: 'Máximo',
      skillsCost: '{n} KP', skillsLevel: 'Nv {n}/{max}', skillsPrereq: 'Desbloquea antes el nivel anterior de esta rama',
      skillsNoKp: 'No hay KP suficientes', skillsErr: 'Esa habilidad aún no se puede comprar.',
      skillsZoomIn: 'Acercar', skillsZoomOut: 'Alejar', skillsZoomReset: 'Restablecer vista',
      skillsFullscreen: 'Pantalla completa', skillsExitFullscreen: 'Cerrar pantalla completa', skillsBackToPanel: 'Volver al panel',
      skillsTreeControls: 'Controles del árbol', skillsPoints: 'pts',
      skillsBuy: 'Comprar', skillsSelectHint: 'Toca un nodo para ver su efecto y su coste.', skillsTier: 'Tramo',
      codexBtn: 'Códice de patrones', codexTitle: 'Códice de patrones', codexClose: 'Cerrar códice',
      codexFeatured: 'Destacado hoy: {name}', codexTell: 'Señal', codexBonus: 'Patrón destacado: +15 % de profundidad y +1 KP.',
      codexLocked: 'Llega a 1500 m para activar los bonos de patrón.', codexZones: 'Zonas de profundidad', codexZoneLocked: 'Bloqueada hasta {n} m',
      codexHazard: 'Peligro', codexReward: 'Recompensa', codexPrompt: 'Pregunta de zona', codexNone: 'Ninguno',
      scenesBtn: 'Escenas', scenesTitle: 'Escenas de inmersión', scenesClose: 'Cerrar escenas', scenesAuto: 'Automática · escena de zona',
      scenesUse: 'Usar', scenesSelected: 'Seleccionada', scenesLockedDepth: 'Se desbloquea a {n} m', scenesLockedSkill: 'Se desbloquea en el árbol de habilidades',
      dailyTitle: 'Racha diaria', dailyCount: 'Día {n} · mejor {b}', dailyNext: 'Próxima recompensa en {n} día(s)',
      dailyClaim: 'Reclamar +{kp} KP · +{gems} gemas · +{bucks} Krillibucks', dailyClaimed: 'Recompensa reclamada', dailyNone: 'Aún no hay recompensa',
      dailyClaimOk: 'Recompensa diaria: +{kp} KP · +{gems} gemas · +{bucks} Krillibucks', dailyClaimWait: 'Termina la inmersión de hoy para reclamar.',
      dailyClaimErr: 'Esa recompensa aún no se puede reclamar.',
      comboBroken: '¡Combo roto!', perfectDive: '¡Inmersión perfecta!', zoneNow: 'Zona: {name}', hazardNow: 'Peligro: {name}',
      patternNow: 'Patrón: {name}', patternFeaturedNow: 'Patrón destacado: {name}',
      zonePromptBonus: '¡Pregunta de zona! +1 KP y +5 % de profundidad', patternBonusHit: '¡Bono de patrón! +15 % de profundidad y +1 KP',
      sceneLabel: 'Escena: {name}', dailyStreakShort: 'Racha diaria {n}', zoneRewardLine: 'Recompensa: {desc}', zoneLockedLine: 'Bloqueada',
      entryToday: 'Hoy: {today} m · Récord: {best} m', recordBrokenLine: '¡NUEVO RÉCORD! {n} m', recordFlash: '¡NUEVO RÉCORD!', recordGap: 'A {n} m de tu récord', soCloseTitle: '¡Casi!', soCloseRecord: 'te faltaron {n} m para tu récord', soCloseLetters: 'letras que faltaban: {n} · {pattern}', soCloseNearStreak: 'a {n} de tu racha de {goal}', soCloseNearMission: 'a {n} de «{mission}»', soCloseAgain: 'Una más', soCloseHint: '¿Otra inmersión?', shieldLabel: 'Escudo ×1', shieldDesc: 'El escudo de Krillion bloquea 1 erizo marino. Vuelve al empezar cada inmersión.', shieldBlocked: '¡El escudo bloqueó el erizo!', mascotAria: 'Krillion, tu compañero de inmersión', mascotAura: 'Aura',
      milestoneNext: 'Próximo hito: {depth} m · +{bucks} Krillibucks', milestoneKpNote: ' · +{kp} KP', milestoneDone: 'Todos los hitos de profundidad alcanzados',
      milestoneNote: 'Hito de {depth} m · +{bucks} Krillibucks', milestoneKpLine: ' · +{kp} KP', milestoneBurst: '¡HITO {depth} m!',
      quickNote: '¡Rápido! +{kp} KP', quickBadge: '¡RÁPIDO!',
      dropChest: '¡Cofre! +{bucks} Krillibucks', dropGems: '¡Gemas! +{gems} gemas',
      jackpotLine: '¡JACKPOT ONE IN A KRILLION! +{bucks} Krillibucks · +{gems} gemas · +{kp} KP', jackpotBadge: '¡JACKPOT!',
      missionsTitle: 'Misiones diarias', missionProgress: '{a}/{b}', missionClaimBtn: 'Reclamar +{kp} KP · +{bucks} Krillibucks', missionClaimed: 'Reclamada', missionDone: 'Hecha',
      missionClaimOk: 'Recompensa de misión: +{kp} KP · +{bucks} Krillibucks', missionClaimErr: 'Esa misión aún no se puede reclamar.',
      comebackNow: 'Impulso de remontada: +{pct} % de profundidad · quedan {mins} min', comebackLine: 'Próxima inmersión: +{pct} % de profundidad durante {mins} min', comebackHit: '¡Impulso de remontada! +{pct} % de profundidad',
      comboPop: '¡COMBO ×{mult}!', endLoot: 'Botines raros en esta inmersión: {n}', endMilestones: 'Hitos: +{bucks} Krillibucks · +{kp} KP'
    });
    Object.assign(T.fr, {
      skillsBtn: 'Arbre de compétences', skillsTitle: 'Arbre de compétences Krill', skillsClose: 'Fermer l’arbre de compétences',
      skillsAvailable: '{n} KP disponibles', skillsSpent: '{n} KP dépensés', skillsRespec: 'Réinitialiser · rembourser {n} KP',
      skillsRespecDone: 'Compétences réinitialisées · {n} KP remboursés', skillsBought: '{name} · niveau {n}',
      skillsLocked: 'Verrouillée', skillsAvailableState: 'Disponible', skillsOwned: 'Achetée', skillsMax: 'Maximum',
      skillsCost: '{n} KP', skillsLevel: 'Nv {n}/{max}', skillsPrereq: 'Débloque d’abord le niveau précédent de cette branche',
      skillsNoKp: 'Pas assez de KP', skillsErr: 'Cette compétence ne peut pas encore être achetée.',
      skillsZoomIn: 'Zoom avant', skillsZoomOut: 'Zoom arrière', skillsZoomReset: 'Réinitialiser la vue',
      skillsFullscreen: 'Plein écran', skillsExitFullscreen: 'Quitter le plein écran', skillsBackToPanel: 'Retour au panneau',
      skillsTreeControls: 'Contrôles de l’arbre', skillsPoints: 'pts',
      skillsBuy: 'Acheter', skillsSelectHint: 'Touchez un nœud pour voir son effet et son coût.', skillsTier: 'Palier',
      codexBtn: 'Codex des motifs', codexTitle: 'Codex des motifs', codexClose: 'Fermer le codex',
      codexFeatured: 'À la une aujourd’hui : {name}', codexTell: 'Indice', codexBonus: 'Motif à la une : +15 % de profondeur et +1 KP.',
      codexLocked: 'Atteins 1500 m pour activer les bonus de motif.', codexZones: 'Zones de profondeur', codexZoneLocked: 'Verrouillée jusqu’à {n} m',
      codexHazard: 'Danger', codexReward: 'Récompense', codexPrompt: 'Question de zone', codexNone: 'Aucun',
      scenesBtn: 'Scènes', scenesTitle: 'Scènes de plongée', scenesClose: 'Fermer les scènes', scenesAuto: 'Auto · scène de zone',
      scenesUse: 'Utiliser', scenesSelected: 'Sélectionnée', scenesLockedDepth: 'Se débloque à {n} m', scenesLockedSkill: 'Se débloque dans l’arbre de compétences',
      dailyTitle: 'Série quotidienne', dailyCount: 'Jour {n} · record {b}', dailyNext: 'Prochaine récompense dans {n} jour(s)',
      dailyClaim: 'Réclamer +{kp} KP · +{gems} gemmes · +{bucks} Krillibucks', dailyClaimed: 'Récompense réclamée', dailyNone: 'Aucune récompense prête',
      dailyClaimOk: 'Récompense quotidienne : +{kp} KP · +{gems} gemmes · +{bucks} Krillibucks', dailyClaimWait: 'Termine la plongée du jour pour réclamer.',
      dailyClaimErr: 'Cette récompense ne peut pas encore être réclamée.',
      comboBroken: 'Combo brisé !', perfectDive: 'Plongée parfaite !', zoneNow: 'Zone : {name}', hazardNow: 'Danger : {name}',
      patternNow: 'Motif : {name}', patternFeaturedNow: 'Motif à la une : {name}',
      zonePromptBonus: 'Question de zone ! +1 KP et +5 % de profondeur', patternBonusHit: 'Bonus de motif ! +15 % de profondeur et +1 KP',
      sceneLabel: 'Scène : {name}', dailyStreakShort: 'Série quotidienne {n}', zoneRewardLine: 'Récompense : {desc}', zoneLockedLine: 'Verrouillée',
      entryToday: 'Aujourd’hui : {today} m · Record : {best} m', recordBrokenLine: 'NOUVEAU RECORD ! {n} m', recordFlash: 'NOUVEAU RECORD !', recordGap: 'À {n} m de ton record', soCloseTitle: 'Presque !', soCloseRecord: 'il te manquait {n} m pour ton record', soCloseLetters: 'lettres manquantes : {n} · {pattern}', soCloseNearStreak: 'à {n} de ta série de {goal}', soCloseNearMission: 'à {n} de « {mission} »', soCloseAgain: 'Replonger', soCloseHint: 'Encore une plongée ?', shieldLabel: 'Bouclier ×1', shieldDesc: 'Le bouclier de Krillion bloque le prochain oursin. Il revient au début de chaque plongée.', shieldBlocked: 'Le bouclier a bloqué l’oursin !', mascotAria: 'Krillion, ton compagnon de plongée', mascotAura: 'Aura',
      milestoneNext: 'Prochain palier : {depth} m · +{bucks} Krillibucks', milestoneKpNote: ' · +{kp} KP', milestoneDone: 'Tous les paliers de profondeur atteints',
      milestoneNote: 'Palier de {depth} m · +{bucks} Krillibucks', milestoneKpLine: ' · +{kp} KP', milestoneBurst: 'PALIER {depth} m !',
      quickNote: 'Rapide ! +{kp} KP', quickBadge: 'RAPIDE !',
      dropChest: 'Coffre ! +{bucks} Krillibucks', dropGems: 'Gemmes ! +{gems} gemmes',
      jackpotLine: 'JACKPOT ONE IN A KRILLION ! +{bucks} Krillibucks · +{gems} gemmes · +{kp} KP', jackpotBadge: 'JACKPOT !',
      missionsTitle: 'Missions du jour', missionProgress: '{a}/{b}', missionClaimBtn: 'Réclamer +{kp} KP · +{bucks} Krillibucks', missionClaimed: 'Réclamée', missionDone: 'Faite',
      missionClaimOk: 'Récompense de mission : +{kp} KP · +{bucks} Krillibucks', missionClaimErr: 'Cette mission n’est pas encore réclamable.',
      comebackNow: 'Bonus de retour : +{pct} % de profondeur · {mins} min restantes', comebackLine: 'Prochaine plongée : +{pct} % de profondeur pendant {mins} min', comebackHit: 'Bonus de retour ! +{pct} % de profondeur',
      comboPop: 'COMBO ×{mult} !', endLoot: 'Butins rares de cette plongée : {n}', endMilestones: 'Paliers : +{bucks} Krillibucks · +{kp} KP'
    });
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
    const locPack = (pack) => (pack ? (pack[short()] || pack.en || '') : '');
    const locName = (obj) => locPack(obj && obj.name);
    const locDesc = (obj) => locPack(obj && obj.desc);
    const locPassive = (obj) => locPack(obj && obj.passive);
    const eventBanner = (ev) => {
      if (!ev || !ev.type) return null;
      const info = KO.DEEP_EVENTS && KO.DEEP_EVENTS[ev.type];
      const box = el('div', 'ko-event-banner');
      box.dataset.ko = 'deep-event';
      box.dataset.event = ev.type;
      const art = el('span', 'ko-event-art ko-event-art-' + ev.type);
      art.setAttribute('aria-hidden', 'true');
      art.appendChild(el('i', 'ko-event-px'));
      box.appendChild(art);
      box.dataset.blocked = ev.blocked === true ? 'true' : 'false';
      box.appendChild(el('span', 'ko-event-text', ev.blocked === true ? t('shieldBlocked') : tf('eventLine', { name: locName(info) || ev.type, desc: locDesc(info) || '' })));
      return box;
    };
    const friendsLine = (friends) => {
      const on = (Array.isArray(friends) ? friends : []).filter((f) => f.unlocked === true);
      if (!on.length) return null;
      const box = el('div', 'ko-friends-line');
      box.dataset.ko = 'friends-line';
      box.appendChild(el('span', 'ko-friends-label', t('friendsTitle') + ': '));
      box.appendChild(el('span', 'ko-friends-names', on.map((f) => locName(f) + ' (' + locPassive(f) + ')').join(' · ')));
      return box;
    };
    const num = (v) => {
      const tag = lang() === 'es' ? 'es-ES' : lang() === 'fr' ? 'fr-FR' : 'en-GB';
      const value = Math.round(Number(v) || 0);
      try { return new Intl.NumberFormat(tag).format(value); } catch (_) { return String(value); }
    };
    const fmtBucks = (v) => {
      const tag = lang() === 'es' ? 'es-ES' : lang() === 'fr' ? 'fr-FR' : 'en-GB';
      const value = Math.round((Number(v) || 0) * 100) / 100;
      try { return new Intl.NumberFormat(tag, { maximumFractionDigits: 2 }).format(value); } catch (_) { return String(value); }
    };
    const fmtCoins = fmtBucks;
    const fmtInterest = (v) => {
      const tag = lang() === 'es' ? 'es-ES' : lang() === 'fr' ? 'fr-FR' : 'en-GB';
      const value = Math.round((Number(v) || 0) * 100) / 100;
      try { return new Intl.NumberFormat(tag, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value); } catch (_) { return value.toFixed(2); }
    };
    const fmtInterestRate = (units) => {
      const tag = lang() === 'es' ? 'es-ES' : lang() === 'fr' ? 'fr-FR' : 'en-GB';
      const value = (Number(units) || 0) / 1e12;
      try { return new Intl.NumberFormat(tag, { maximumFractionDigits: 12 }).format(value); } catch (_) { return String(value); }
    };
    const fmtInterestInterval = (ms) => {
      const tag = lang() === 'es' ? 'es-ES' : lang() === 'fr' ? 'fr-FR' : 'en-GB';
      const value = (Number(ms) || 0) / 1000;
      try { return new Intl.NumberFormat(tag, { maximumFractionDigits: 4 }).format(value); } catch (_) { return String(value); }
    };
    const interestLineText = (st) => tf('interestLine', {
      rate: fmtInterestRate(st && st.interestRateUnits),
      interval: fmtInterestInterval(st && st.interestIntervalMs)
    });
    const fmtMoney = (v) => '$' + fmtCoins(v);
    const sinkNarrative = (depth) => {
      const d = Math.max(0, Number(depth) || 0);
      const pack = SINK_NARR[lang()] || SINK_NARR['en-US'];
      let line = pack[0][1];
      for (const row of pack) if (d >= row[0]) line = row[1];
      return line.replace(/\{n\}/g, num(d));
    };
    const rulerMaxFor = (d) => {
      const need = Math.max(MAX_DEPTH, Number(d) || 0);
      if (need <= MAX_DEPTH) return MAX_DEPTH;
      for (const v of RULER_EXT_LABELS) if (v >= need) return v;
      return Math.ceil(need / 100000) * 100000;
    };
    const rulerU = (d, maxD) => {
      const x = Math.max(0, Number(d) || 0);
      const m = Math.max(1, Number(maxD) || MAX_DEPTH);
      return Math.log1p(x / 50) / Math.log1p(m / 50);
    };
    const rulerLabelList = (maxD) => {
      const out = RULER_LABELS.filter((v) => v <= maxD);
      for (const v of RULER_EXT_LABELS) { if (v > MAX_DEPTH && v <= maxD) out.push(v); }
      if (out[out.length - 1] !== maxD) out.push(maxD);
      return out;
    };
    const rulerTickList = (maxD) => {
      const labels = rulerLabelList(maxD);
      const set = new Set(RULER_TICKS.filter((v) => v <= maxD));
      for (const v of labels) set.add(v);
      if (maxD > MAX_DEPTH) {
        for (let i = 1; i < labels.length; i += 1) set.add(Math.round((labels[i - 1] + labels[i]) / 2));
      }
      return Array.from(set).sort((a, b) => a - b);
    };
    const sinkDuration = (from, to) => {
      const delta = Math.abs((Number(to) || 0) - (Number(from) || 0));
      return delta > 0 ? SINK_MS : 0;
    };
    const readHudPref = () => {
      try { return window.localStorage.getItem(HUD_PREF_KEY) === '1'; } catch (_) { return false; }
    };
    const writeHudPref = (on) => {
      try { window.localStorage.setItem(HUD_PREF_KEY, on ? '1' : '0'); } catch (_) {}
    };
    const hasActiveRun = () => {
      try {
        const app = root.BOApp;
        if (!app || typeof app.getRun !== 'function') return true;
        const r = app.getRun();
        return !!(r && Number.isFinite(r.money));
      } catch (_) { return false; }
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
    const AIR_PCT = [0, 34, 67, 100];
    const airPct = () => AIR_PCT[clamp(air, 0, airMax)];
    const depthTop = (d) => (DEPTH_TOP_VH + depthRatio(d) * CAMERA_VH) + 'vh';
    const krillTopVh = (d) => {
      const r = depthRatio(d);
      for (let i = 1; i < KRILL_TOP_ANCHORS.length; i += 1) {
        const hi = KRILL_TOP_ANCHORS[i];
        if (r <= hi[0]) {
          const lo = KRILL_TOP_ANCHORS[i - 1];
          return lo[1] + (hi[1] - lo[1]) * ((r - lo[0]) / (hi[0] - lo[0]));
        }
      }
      return KRILL_TOP_ANCHORS[KRILL_TOP_ANCHORS.length - 1][1];
    };

    let overlay = null, panel = null, centerEl = null, rulerEl = null, rulerRefs = null, drawerEl = null, toastEl = null, topbarRefs = null, ocean = null, faucetCornerEl = null, petRideEl = null, mascotEl = null;
    let collectionOpen = false, collectionEl = null, achToastEl = null, achToastTimer = null, lastEvent = null, achievementToast = null;
    let skillsOpen = false, skillsEl = null, skillBranch = 'depth', skillSelected = '', skillMsg = '', skillsFullscreen = false, skillZoom = 0.6, skillPanX = 0, skillPanY = 0, skillFocusPending = false;
    let codexOpen = false, codexEl = null, scenesOpen = false, scenesEl = null, sceneMsg = '', dailyMsg = '', missionMsg = '';
    let collectionFilter = 'all', collectionOwnedOnly = false, collectionPreview = null, collectionSort = 'catalog', collectionSearch = '';
    let rulerLastDepth = null, rulerSnapRaf = null;
    let timer = null, ticker = null, freezeTimer = null, freezeFlashTimer = null, sinkTimer = null, sinkAnimTimer = null, countdownTimer = null, clockCountdown = 0, toastTimer = null, layoutRaf = null, resizeObserver = null, prevScroll = 0, speedTimer = null;
    let mode = 'entry', free = false, current = null, queue = [], qpos = 0, promptNo = 1;
    let closing = null, oops = null, levelNote = null, ballastNote = null, lastAnswerResult = null, duplicateMsg = null, duplicateSeen = 0;
    let refusedMsg = null, verdict = null, verdictTimer = null, air = 3, airMax = 3, packMsg = '';
    let divePrompts = [], diveAnswered = {};
    let clockStarted = false, clockPrompt = null, clockEnd = 0, clockTotal = KO.TIMER_MS, clockRefs = { clock: null, num: null, segs: [], freeze: null, frost: null, flakes: null }, clockTick = 0, clockFreezeCount = 0, clockPromptPos = 0, clockFreezeUntil = 0;
    let comboBreakTimer = null, lastCombo = 0;
    let accepted = new Set(), runAnswers = [], runDepth = 0, freeDepth = 0, freeCount = 0;
    let sink = null, drawerOpen = false;
    let hudShown = HUD_ABOVE_DIVE;
    let shopOffersCache = null, shopMilestoneOpen = 0;
    let audioBefore = null, audioChanged = false, diveSoundOn = true, lastMusicScale = null, musicFactor = 1;
    let ambienceEl = null, ambienceTimer = null, ambienceFadeTimer = null, ambienceExternalTimer = null;
    let ambienceMode = 'off', ambienceExternal = false, ambienceAvailable = true, ambienceBlocks = 0;
    let deepEl = null, deepFadeTimer = null, deepOceanAvailable = true;
    let diveAudioCtx = null, diveAudioMaster = null, diveAudioNoise = null, diveAudioBed = null;
    let diveAudioFailed = false, diveAudioSession = 0;
    let diveAudioStats = { created: 0, splash: 0, answer: 0, descent: 0, pearly: 0, crit: 0, supercrit: 0, oceanic: 0, bubbles: 0, blub: 0, kp: 0, blocked: 0, nodes: 0, quick: 0, combo: 0, milestone: 0, drop: 0, record: 0, jackpot: 0, almost: 0, lastCue: null, lastRatio: 0, lastPitchHz: 0, lastCutoffHz: 0, bedActive: false, bedPitchHz: 0, bedCutoffHz: 0 };
    let currentKrillTopVh = KRILL_TOP_ANCHORS[0][1];
    let hudBottomPx = 0, topbarBottomPx = 0;
    let lastShare = '', lastReport = '';
    let currentDepth = 0;
    let sceneLevelPrev = null, sceneLevelPopTimer = null;
    let asleepNow = false, interestTimer = null, wakeTimer = null, lastInputAt = 0, blubTimer = null, blubAt = 0;
    let gateToastEl = null, gateToastTimer = null;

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
    const stopCountdown = () => {
      if (countdownTimer !== null) { clearInterval(countdownTimer); countdownTimer = null; }
      clockCountdown = 0;
    };
    const stopClock = () => {
      if (timer !== null) { clearTimeout(timer); timer = null; }
      if (ticker !== null) { clearInterval(ticker); ticker = null; }
      if (freezeTimer !== null) { clearInterval(freezeTimer); freezeTimer = null; }
      if (freezeFlashTimer !== null) { clearTimeout(freezeFlashTimer); freezeFlashTimer = null; }
      stopCountdown();
      clockPrompt = null; clockEnd = 0; clockFreezeUntil = 0; clockRefs = { clock: null, num: null, segs: [], freeze: null, frost: null, flakes: null };
    };
    const stopVerdict = () => {
      if (verdictTimer !== null) { clearTimeout(verdictTimer); verdictTimer = null; }
    };
    const stopSinkAnim = () => {
      try {
        if (ocean && ocean.krill && ocean.krill.root) {
          ocean.krill.root.classList.remove('ko-sinking');
          ocean.krill.root.style.removeProperty('--ko-sink-from');
        }
        if (overlay) overlay.classList.remove('ko-sinking');
      } catch (_) {}
    };
    const stopSink = () => {
      if (sinkTimer !== null) { clearTimeout(sinkTimer); sinkTimer = null; }
      if (sinkAnimTimer !== null) { clearInterval(sinkAnimTimer); sinkAnimTimer = null; }
      stopSinkAnim();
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
    const clearAchievementToast = () => {
      if (achToastTimer !== null) { clearTimeout(achToastTimer); achToastTimer = null; }
      achievementToast = null;
      if (achToastEl) {
        achToastEl.hidden = true;
        achToastEl.classList.remove('ko-show');
        achToastEl.textContent = '';
      }
    };
    const queueAchievementToast = (ids) => {
      const list = (Array.isArray(ids) ? ids : []).filter(Boolean);
      if (!list.length || !achToastEl) return;
      const names = list.map((id) => {
        const a = (KO.ACHIEVEMENTS || []).find((x) => x.id === id);
        return a ? locName(a) : String(id);
      });
      achievementToast = list.slice();
      achToastEl.dataset.ids = list.join(',');
      achToastEl.textContent = tf('achievementUnlocked', { name: names.join(' · ') });
      achToastEl.hidden = false;
      achToastEl.classList.add('ko-show');
      if (achToastTimer !== null) clearTimeout(achToastTimer);
      achToastTimer = setTimeout(() => {
        achToastTimer = null;
        if (achToastEl) {
          achToastEl.hidden = true;
          achToastEl.classList.remove('ko-show');
        }
        achievementToast = null;
      }, 4200);
    };
    const motionOK = () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
      try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false; } catch (_) {}
      if (document.body && (document.body.classList.contains('reduced-motion') || document.body.classList.contains('motion-off') || document.body.classList.contains('ko-effects-off'))) return false;
      return true;
    };
    function divePlayerLevel() {
      const h = host();
      if (h && typeof h.playerLevel === 'function') {
        try { const v = Number(h.playerLevel()); if (Number.isFinite(v) && v > 0) return v; } catch (_) {}
      }
      try {
        const app = root.BOApp;
        if (app && typeof app.getProfile === 'function') {
          const p = app.getProfile();
          const v = Number(p && p.progression && p.progression.level);
          if (Number.isFinite(v) && v > 0) return v;
        }
      } catch (_) {}
      return null;
    }
    /* v19-98: the one Player Level gate of the dive; open() and Levels both read it. */
    const DIVE_UNLOCK_LEVEL = 50;
    const diveUnlocked = () => { const lv = divePlayerLevel(); return lv === null || lv >= DIVE_UNLOCK_LEVEL; };
    function showDiveGateToast() {
      try {
        ensureStyle();
        if (gateToastTimer !== null) { clearTimeout(gateToastTimer); gateToastTimer = null; }
        if (gateToastEl) { try { gateToastEl.remove(); } catch (_) {} gateToastEl = null; }
        const node = el('div', 'ko-gate-toast', t('levelGate'));
        node.dataset.ko = 'dive-gate-toast';
        node.setAttribute('role', 'status');
        document.body.appendChild(node);
        node.classList.add('ko-show');
        gateToastEl = node;
        gateToastTimer = setTimeout(() => {
          gateToastTimer = null;
          if (gateToastEl) { try { gateToastEl.classList.remove('ko-show'); } catch (_) {} }
          const old = gateToastEl;
          gateToastEl = null;
          setTimeout(() => { try { if (old && old.parentNode) old.parentNode.removeChild(old); } catch (_) {} }, 220);
        }, 2400);
      } catch (_) {}
    }
    const clearWakeAnim = () => {
      if (wakeTimer !== null) { clearTimeout(wakeTimer); wakeTimer = null; }
      try {
        if (ocean && ocean.krill && ocean.krill.root) ocean.krill.root.classList.remove('ko-krillion-wake');
      } catch (_) {}
    };
    function stopInterestWatch() {
      if (interestTimer !== null) { clearInterval(interestTimer); interestTimer = null; }
    }
    function startInterestWatch() {
      stopInterestWatch();
      if (typeof setInterval !== 'function') return;
      interestTimer = setInterval(() => {
        if (!overlay || free) return;
        const h = host();
        if (!h || typeof h.interest !== 'function') return;
        let res = null;
        try { res = h.interest(); } catch (_) { return; }
        if (res && Array.isArray(res.achievements) && res.achievements.length) { try { queueAchievementToast(res.achievements); } catch (_) {} }
        const wasAsleep = asleepNow;
        const st = statusNow();
        if (!st) return;
        if ((res && res.changed) || (st.asleep === true) !== wasAsleep) paint();
      }, 1000);
    }
    function wakeKrill() {
      if (!overlay || free) return;
      const h = host();
      if (!h || typeof h.activity !== 'function') return;
      if (!asleepNow) return;
      let res = null;
      try { res = h.activity(); } catch (_) { res = null; }
      if (res && res.ok === false) return;
      if (res && Array.isArray(res.achievements) && res.achievements.length) { try { queueAchievementToast(res.achievements); } catch (_) {} }
      asleepNow = false;
      lastInputAt = Date.now();
      if (ocean && ocean.krill && ocean.krill.root) {
        const kr = ocean.krill.root;
        kr.classList.remove('ko-krillion-sleep');
        kr.classList.remove('ko-krillion-wake');
        void kr.offsetWidth;
        kr.classList.add('ko-krillion-wake');
        if (wakeTimer !== null) clearTimeout(wakeTimer);
        wakeTimer = setTimeout(() => {
          wakeTimer = null;
          if (ocean && ocean.krill && ocean.krill.root) ocean.krill.root.classList.remove('ko-krillion-wake');
        }, 520);
      }
      paint();
    }
    function blubKrill() {
      if (!overlay || !ocean || !ocean.krill) return false;
      const now = Date.now();
      if (now - blubAt < 90) return false;
      blubAt = now;
      const kr = ocean.krill;
      const root = kr.root;
      if (!root) return false;
      root.dataset.blub = String((Number(root.dataset.blub) || 0) + 1);
      root.classList.remove('ko-blubbing');
      void root.offsetWidth;
      root.classList.add('ko-blubbing');
      if (kr.speech) {
        kr.speech.textContent = t('blub');
        kr.speech.hidden = false;
      }
      if (Array.isArray(kr.blubBubbles)) {
        for (const b of kr.blubBubbles) b.hidden = false;
      }
      if (blubTimer !== null) clearTimeout(blubTimer);
      blubTimer = setTimeout(() => {
        blubTimer = null;
        if (!ocean || !ocean.krill) return;
        const k = ocean.krill;
        if (k.root) k.root.classList.remove('ko-blubbing');
        if (k.speech) k.speech.hidden = true;
        if (Array.isArray(k.blubBubbles)) for (const b of k.blubBubbles) b.hidden = true;
      }, 950);
      playDiveCue('blub', { ratio: depthRatio(currentDepth) });
      return true;
    }
    let krillPetAt = 0, krillPetFailed = false;
    function petKrillTap() {
      krillPetFailed = false;
      const now = Date.now();
      if (now - krillPetAt < 1500) return false;
      const h = host();
      if (!h || typeof h.pet !== 'function') return false;
      let res = null;
      try { res = h.pet(); } catch (error) { krillPetFailed = true; res = { ok: false, message: t('writeFail') }; }
      if (res && res.ok === false) { krillPetFailed = true; showToast(res.message || t('writeFail')); return false; }
      if (!res || !res.ok) return false;
      krillPetAt = now;
      const k = ocean && ocean.krill;
      if (k && k.root) {
        k.root.classList.remove('ko-krillion-pet');
        void k.root.offsetWidth;
        k.root.classList.add('ko-krillion-pet');
        if (k.speech) { k.speech.hidden = false; k.speech.textContent = '♥'; }
      }
      try { playDiveCue('blub', { ratio: depthRatio(currentDepth) }); } catch (_) {}
      return true;
    }
    function onKrillTap(e) {
      if (e && typeof e.preventDefault === 'function') e.preventDefault();
      if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      if (!overlay) return;
      if (asleepNow) wakeKrill();
      const petted = petKrillTap();
      if (petted) { paint(); return; }
      if (krillPetFailed) return;
      blubKrill();
    }
    function onAnyInput(e) {
      if (!overlay || free || asleepNow) return;
      try {
        if (e && e.target && e.target.closest && e.target.closest('[data-ko="krill-hit"],[data-ko="dive-krill"]')) return;
      } catch (_) {}
      const now = Date.now();
      if (now - lastInputAt < 250) return;
      lastInputAt = now;
      const h = host();
      if (h && typeof h.activity === 'function') {
        try { const res = h.activity(); if (res && Array.isArray(res.achievements) && res.achievements.length) queueAchievementToast(res.achievements); } catch (_) {}
      }
    }

    const KP_FX_MS = 950;
    let kpFx = null, kpFxRaf = null, kpFxLayer = null;
    let topbarLevelPrev = null, topbarLevelPopTimer = null, topbarDepthPrev = null, topbarDepthPopTimer = null, topbarStreakPrev = null, topbarStreakPopTimer = null;
    function kpFractionOf(st) {
      if (!st) return null;
      if (st.next && Number(st.next.span) > 0) return clamp(Number(st.next.have) / Number(st.next.span), 0, 1);
      if (st.next === null) return 1;
      return null;
    }
    function kpFxNow() {
      return (typeof performance !== 'undefined' && performance && typeof performance.now === 'function') ? performance.now() : Date.now();
    }
    function kpFxEase(t) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3); }
    function kpFxProgress() {
      if (!kpFx) return 1;
      return Math.max(0, Math.min(1, (kpFxNow() - kpFx.start) / kpFx.dur));
    }
    function kpFxCurrent() {
      if (!kpFx) return null;
      return kpFx.from + (kpFx.to - kpFx.from) * kpFxEase(kpFxProgress());
    }
    function kpSetFill(node, frac) {
      if (!node) return;
      const f = clamp(Number(frac) || 0, 0, 1);
      node.style.width = (f * 100).toFixed(1) + '%';
      try { node.dataset.fill = f.toFixed(4); } catch (_) {}
    }
    function kpFxCleanup(applyFinal) {
      if (kpFxRaf !== null) {
        const cancel = root.cancelAnimationFrame || root.clearTimeout;
        try { cancel(kpFxRaf); } catch (_) {}
        kpFxRaf = null;
      }
      if (kpFxLayer) { try { kpFxLayer.remove(); } catch (_) {} kpFxLayer = null; }
      if (kpFx && applyFinal) {
        kpSetFill(topbarRefs && topbarRefs.fill, kpFx.to);
        if (ocean && ocean.krill) {
          kpSetFill(ocean.krill.lvFill, kpFx.to);
          if (ocean.krill.lv) ocean.krill.lv.dataset.fill = kpFx.to.toFixed(4);
          if (ocean.krill.lvBar) ocean.krill.lvBar.dataset.fill = kpFx.to.toFixed(4);
        }
      }
      kpFx = null;
    }
    function kpOverlayPoint(clientX, clientY) {
      const r = overlay && overlay.getBoundingClientRect ? overlay.getBoundingClientRect() : { left: 0, top: 0 };
      return { x: clientX - (r.left || 0), y: clientY - (r.top || 0) };
    }
    function kpTargetCenter(node) {
      if (!node || !node.getBoundingClientRect) return null;
      const r = node.getBoundingClientRect();
      if (!(r.width > 0 && r.height > 0)) return null;
      return kpOverlayPoint(r.left + r.width / 2, r.top + r.height / 2);
    }
    function queueKpGainFx(beforeSt, r) {
      const gain = Math.max(0, Math.floor(Number(r && r.kp) || 0));
      if (!(gain > 0)) return;
      playDiveCue('kp', { ratio: depthRatio(currentDepth) });
      kpFxCleanup(true);
      const afterSt = statusNow();
      const from = kpFractionOf(beforeSt);
      const to = kpFractionOf(afterSt);
      if (from === null || to === null) return;
      if (!motionOK()) {
        kpSetFill(topbarRefs && topbarRefs.fill, to);
        if (ocean && ocean.krill) {
          kpSetFill(ocean.krill.lvFill, to);
          if (ocean.krill.lv) ocean.krill.lv.dataset.fill = to.toFixed(4);
          if (ocean.krill.lvBar) ocean.krill.lvBar.dataset.fill = to.toFixed(4);
        }
        return;
      }
      if (!overlay || typeof root.requestAnimationFrame !== 'function') return;
      const levelBefore = Number((beforeSt && beforeSt.level) || r.levelBefore || 1);
      const levelAfter = Number((afterSt && afterSt.level) || r.levelAfter || levelBefore);
      const label = tf('kpGain', { n: num(gain) });
      const layer = el('div', 'ko-kp-fx');
      layer.dataset.ko = 'kp-fx';
      layer.setAttribute('aria-hidden', 'true');
      const source = centerEl && centerEl.getBoundingClientRect ? centerEl.getBoundingClientRect() : null;
      const src = source && source.width > 0 && source.height > 0
        ? kpOverlayPoint(source.left + source.width / 2, source.top + Math.min(source.height * 0.45, 180))
        : { x: (overlay.clientWidth || 360) / 2, y: (overlay.clientHeight || 640) * 0.48 };
      const targets = [
        { key: 'topbar', el: topbarRefs && topbarRefs.barTrack },
        { key: 'badge', el: ocean && ocean.krill && ocean.krill.lvBar }
      ];
      const nodes = [];
      for (const t of targets) {
        const center = kpTargetCenter(t.el);
        if (!center) continue;
        const fly = el('span', 'ko-kp-fly', label);
        fly.dataset.ko = 'kp-fly';
        fly.dataset.koTarget = t.key;
        const plus = el('span', 'ko-kp-plus', label);
        plus.dataset.ko = 'kp-plus';
        plus.dataset.koTarget = t.key;
        layer.appendChild(fly);
        layer.appendChild(plus);
        nodes.push({ key: t.key, target: center, fly, plus });
      }
      if (!nodes.length) return;
      overlay.appendChild(layer);
      kpFxLayer = layer;
      kpFx = { from, to, gain, levelUp: r.levelUp === true || levelAfter > levelBefore, levelBefore, levelAfter, start: kpFxNow(), dur: KP_FX_MS, nodes, src };
      const step = () => {
        if (!kpFx) return;
        const t = kpFxProgress();
        const frac = kpFx.from + (kpFx.to - kpFx.from) * kpFxEase(t);
        kpSetFill(topbarRefs && topbarRefs.fill, frac);
        if (ocean && ocean.krill) {
          kpSetFill(ocean.krill.lvFill, frac);
          if (ocean.krill.lv) ocean.krill.lv.dataset.fill = frac.toFixed(4);
          if (ocean.krill.lvBar) ocean.krill.lvBar.dataset.fill = frac.toFixed(4);
        }
        for (const n of kpFx.nodes) {
          const e = kpFxEase(t);
          const x = kpFx.src.x + (n.target.x - kpFx.src.x) * e;
          const y = kpFx.src.y + (n.target.y - kpFx.src.y) * e - Math.sin(Math.PI * t) * 24;
          n.fly.style.transform = 'translate3d(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px,0) translate(-50%,-50%) scale(' + (0.9 + 0.15 * e).toFixed(3) + ')';
          n.fly.style.opacity = String(t < 0.72 ? 1 : Math.max(0, 1 - (t - 0.72) / 0.28));
          const appear = Math.max(0, Math.min(1, (t - 0.34) / 0.16));
          const fade = 1 - Math.max(0, Math.min(1, (t - 0.64) / 0.36));
          const rise = 22 * Math.max(0, (t - 0.34) / 0.66);
          n.plus.style.transform = 'translate3d(' + n.target.x.toFixed(2) + 'px,' + (n.target.y - rise).toFixed(2) + 'px,0) translate(-50%,-50%) scale(' + (0.88 + 0.16 * appear).toFixed(3) + ')';
          n.plus.style.opacity = String(Math.min(appear, fade));
        }
        if (t >= 1) { kpFxCleanup(true); return; }
        kpFxRaf = root.requestAnimationFrame(step);
      };
      kpFxRaf = root.requestAnimationFrame(step);
    }

    function statusNow() {
      const h = host();
      if (!h) return null;
      let st = null;
      try { st = (free && typeof h.peek === 'function') ? h.peek() : h.status(); } catch (_) { return null; }
      if (st && Array.isArray(st.achievementsNew) && st.achievementsNew.length) {
        try { queueAchievementToast(st.achievementsNew); } catch (_) {}
      }
      return st;
    }
    function ledger() {
      const h = host();
      if (!h || typeof h.ledger !== 'function') return {};
      try { return h.ledger().answered || {}; } catch (_) { return {}; }
    }
    function shopOptsFrom(st) {
      return { locale: short(), rankTier: st && st.rankTier, playerLevel: st && st.playerLevel };
    }
    function clearShopCache() {
      shopOffersCache = null;
      shopMilestoneOpen = 0;
    }
    function ensureShopCache(st) {
      if (!st || !st.shopPending) { clearShopCache(); return; }
      if (!shopOffersCache || shopMilestoneOpen !== st.shopMilestone) {
        shopOffersCache = (st.shopOffers || []).map((o) => ({
          kind: o.kind, id: o.id, name: o.name, desc: o.desc, price: o.price,
          basePrice: o.basePrice, rarity: o.rarity, level: o.level, levelMult: o.levelMult,
          daily: o.daily === true, dailyBase: Number(o.dailyBase) || 0
        }));
        shopMilestoneOpen = st.shopMilestone;
      }
    }
    function shopOfferState(o, st) {
      const prices = (st && st.shopPrices) || { voucher: KO.SHOP_PRICE || 5, joker: KO.SHOP_PRICE || 5, sell: KO.SELL_PRICE || 2.5, maxJokers: KO.MAX_JOKERS || 4 };
      const owned = o.kind === 'voucher'
        ? (Array.isArray(st && st.vouchers) && st.vouchers.includes(o.id))
        : (Array.isArray(st && st.jokers) && st.jokers.includes(o.id));
      const jokers = Array.isArray(st && st.jokers) ? st.jokers : [];
      const full = o.kind === 'joker' && jokers.length >= (prices.maxJokers || 4);
      const poor = (Number(st && st.bucks) || 0) + 1e-9 < (Number(o.price) || 0);
      return { owned: owned, full: full, poor: poor, buyable: !owned && !full && !poor, reason: owned ? 'owned' : full ? 'jokers-full' : poor ? 'not-enough-bucks' : '' };
    }
    function openFaucetFromDive() {
      const app = root.BOApp;
      if (!app || typeof app.openFaucet !== 'function') { showToast(t('noHost')); return false; }
      try {
        if (overlay) dispose();
        app.openFaucet();
        return true;
      } catch (_) {
        showToast(t('writeFail'));
        return false;
      }
    }
    function enterShop(st) {
      stopClock(); stopSink(); stopVerdict();
      sink = null; verdict = null; current = null; clockStarted = false;
      mode = 'shop';
      ensureShopCache(st);
    }

    /* One pixel-art accessory painter shared by the dive scene, every
       Krillion avatar and the accessory shop previews.  Coordinates are
       sprite pixels relative to the Krillion body's top-left corner, so the
       same shapes scale crisply on any cell size. */
    function paintAccessory(accId, P, layer) {
  /* The swim ring is drawn in two passes: its back arc goes behind the
     Krillion, its front lip and side walls in front, so the body stays
     visible through the hole and reads as sitting inside the float. */
  const floatIds = {
    floaties: 1, 'float-flamingo': 1, 'float-crocodile': 1, 'float-butterfly': 1, 'float-dragonfly': 1,
    'float-duck': 1, 'float-swan': 1, 'float-donut': 1, 'float-turtle': 1, 'float-strawberry': 1,
    'float-whale': 1, 'float-unicorn': 1, 'float-shark': 1, 'float-mouse': 1, 'float-dragon': 1,
    'float-toucan': 1
  };
  if (layer === 'back' && !floatIds[accId] && accId !== 'backpack' && accId !== 'royal-cape') return;
  const paintFloatRing = (ink, layer) => {
    const ring = [
      '....oooooooooooooo....',
      '..ooLLYYYYYYYYYYYYoo..',
      '.oLLYYWWYYYYYYYYWWYYo.',
      '.oYYWWYY........YYWWo.',
      '.oyyWWYY........YYWWo.',
      '..ooyyWWYYWWYYWWyyoo..'
    ];
    for (let r = 0; r < ring.length; r += 1) {
      if (layer === 'back' && r > 2) continue;
      if (layer === 'front' && r <= 2) continue;
      for (let x = 0; x < ring[r].length; x += 1) {
        const ch = ring[r][x];
        if (ink[ch]) P(x, 4 + r, ink[ch]);
      }
    }
  };
  if (accId === 'floaties') {
    /* Chunky yellow-and-white striped inflatable pool float ring around the
       krill's lower-middle body.  The middle stays open so the body shows
       through the ring; the dark rim keeps it readable at small avatar sizes. */
    const ring = [
      '....oooooooooooooo....',
      '..ooLLYYYYYYYYYYYYoo..',
      '.oLLYYWWYYYYYYYYWWYYo.',
      '.oYYWWYY........YYWWo.',
      '.oyyWWYY........YYWWo.',
      '..ooyyWWYYWWYYWWyyoo..'
    ];
    const ink = { o: '#a86b00', L: '#fff2a8', Y: '#ffd93b', W: '#fffaf0', y: '#d9a21a' };
    for (let r = 0; r < ring.length; r += 1) {
      if (layer === 'back' && r > 2) continue;
      if (layer === 'front' && r <= 2) continue;
      for (let x = 0; x < ring[r].length; x += 1) {
        const ch = ring[r][x];
        if (ink[ch]) P(x, 4 + r, ink[ch]);
      }
    }
  } else if (accId === 'ears') {
    for (const x of [5, 14]) {
      for (let y = -3; y <= 0; y += 1) {
        P(x, y, '#fff7fb'); P(x + 1, y, '#ffb6d5');
      }
      P(x, -3, '#ffb6d5'); P(x + 1, -3, '#ff6fae');
    }
  } else if (accId === 'tie') {
    for (let y = 4; y <= 8; y += 1) { P(10, y, '#e63946'); P(11, y, '#9d1c2b'); }
    P(9, 4, '#ff8a95'); P(12, 4, '#ff8a95'); P(10, 4, '#ffd166'); P(11, 4, '#ffd166');
  } else if (accId === 'hula') {
    for (let x = 2; x <= 19; x += 1) {
      P(x, 7, x % 2 ? '#ff4fd8' : '#ffd166');
      P(x, 8, x % 2 ? '#43e0ff' : '#ff4fd8');
    }
    for (let y = 6; y <= 9; y += 1) { P(1, y, '#ffd166'); P(20, y, '#ffd166'); }
  } else if (accId === 'wings') {
    for (let y = 1; y <= 4; y += 1) {
      for (let x = 0; x <= 4 - Math.max(0, y - 2); x += 1) {
        P(x, y, y === 1 ? '#ffffff' : '#dff4ff');
        P(21 - x, y, y === 1 ? '#ffffff' : '#dff4ff');
      }
    }
    P(1, 2, '#8ad8ff'); P(20, 2, '#8ad8ff'); P(2, 3, '#8ad8ff'); P(19, 3, '#8ad8ff');
  } else if (accId === 'bow') {
    for (const x of [8, 12]) {
      for (let y = 4; y <= 5; y += 1) { P(x, y, '#ff6fae'); P(x + 1, y, '#b13d78'); }
    }
    P(10, 4, '#ffe066'); P(11, 4, '#ffe066'); P(10, 5, '#ffd166'); P(11, 5, '#ffd166');
  } else if (accId === 'shades') {
    for (let x = 6; x <= 9; x += 1) { P(x, 2, '#14141c'); P(x, 3, '#5c6b8a'); }
    for (let x = 12; x <= 15; x += 1) { P(x, 2, '#14141c'); P(x, 3, '#5c6b8a'); }
    P(10, 2, '#14141c'); P(11, 2, '#14141c');
    P(6, 2, '#3c3c52'); P(15, 2, '#3c3c52');
  } else if (accId === 'tophat') {
    for (let y = -3; y <= -1; y += 1) for (let x = 8; x <= 13; x += 1) P(x, y, '#1c1c26');
    for (let x = 6; x <= 15; x += 1) P(x, 0, '#1c1c26');
    for (let x = 8; x <= 13; x += 1) P(x, -1, '#ff4fd8');
    P(9, -3, '#3c3c52'); P(10, -3, '#3c3c52');
  } else if (accId === 'scarf') {
    for (let x = 5; x <= 18; x += 1) {
      P(x, 5, x % 4 < 2 ? '#e63946' : '#fff4d0');
      P(x, 6, x % 4 < 2 ? '#9d1c2b' : '#ffd166');
    }
    for (let y = 7; y <= 8; y += 1) { P(5, y, '#e63946'); P(6, y, '#9d1c2b'); }
  } else if (accId === 'flower') {
    for (const [x, y, c] of [[15, 0, '#ff8fb8'], [17, 0, '#ff8fb8'], [14, 1, '#ffb6d5'], [15, 1, '#ffe066'], [16, 1, '#ffe066'], [17, 1, '#ffb6d5'], [18, 1, '#ff8fb8'], [15, 2, '#ff6fae'], [16, 2, '#ff8fb8'], [17, 2, '#ff6fae']]) P(x, y, c);
    P(15, 1, '#fff6b8'); P(16, 1, '#ffe066'); P(15, 2, '#2fae5f'); P(16, 2, '#2fae5f');
  } else if (accId === 'backpack') {
    if (layer !== 'front') {
      for (let y = 3; y <= 7; y += 1) for (let x = 1; x <= 6; x += 1) P(x, y, y === 3 ? '#c98a4a' : '#8a5a2b');
      for (let x = 2; x <= 5; x += 1) P(x, 5, '#5a3418');
      P(2, 3, '#e6b36a'); P(5, 3, '#e6b36a'); P(1, 7, '#5a3418'); P(6, 7, '#5a3418');
    }
    if (layer !== 'back') {
      for (let y = 5; y <= 7; y += 1) P(6, y, '#5a3418');
      for (let x = 17; x <= 19; x += 1) P(x, 5, '#5a3418');
      P(18, 6, '#c98a4a'); P(18, 7, '#c98a4a');
    }
  } else if (accId === 'beret') {
    for (let y = -2; y <= -1; y += 1) for (let x = 11; x <= 17; x += 1) P(x, y, '#2f4b7a');
    for (let x = 9; x <= 19; x += 1) P(x, 0, '#16264d');
    P(11, -2, '#4f74b8'); P(12, -2, '#4f74b8'); P(14, -3, '#16264d');
  } else if (accId === 'medal') {
    for (let x = 9; x <= 11; x += 1) P(x, 5, x === 10 ? '#43e0ff' : '#2b7de0');
    for (let y = 6; y <= 7; y += 1) for (let x = 9; x <= 10; x += 1) P(x, y, (x + y) % 2 ? '#ffe066' : '#ffb000');
    P(9, 6, '#fff6b8'); P(10, 7, '#a86a00');
  } else if (accId === 'cowboy') {
    for (let y = -2; y <= -1; y += 1) for (let x = 11; x <= 16; x += 1) P(x, y, '#8a5a2b');
    for (let x = 11; x <= 16; x += 1) P(x, -1, '#e63946');
    for (let x = 8; x <= 19; x += 1) P(x, 0, x % 2 ? '#5a3418' : '#3a2114');
    P(11, -2, '#c98a4a'); P(12, -2, '#c98a4a');
  } else if (accId === 'halo') {
    for (let x = 12; x <= 17; x += 1) P(x, -2, x % 2 ? '#ffe066' : '#fff6b8');
    P(11, -1, '#ffe066'); P(18, -1, '#ffe066'); P(12, -1, '#fff6b8'); P(17, -1, '#fff6b8');
  } else if (accId === 'royal-cape') {
    if (layer !== 'front') {
      for (let y = 2; y <= 9; y += 1) {
        const wide = y >= 6 ? 3 : 5;
        for (let x = 11 - wide; x <= 11 + wide; x += 1) P(x, y, y % 2 ? '#c8323c' : '#8f1f2b');
      }
      for (let x = 4; x <= 18; x += 1) P(x, 9, '#ffd166');
      P(4, 2, '#ffd166'); P(18, 2, '#ffd166');
    }
    if (layer !== 'back') {
      P(9, 4, '#ffd166'); P(10, 4, '#fff6b8'); P(12, 4, '#fff6b8'); P(13, 4, '#ffd166');
    }
  } else if (accId === 'float-flamingo') {
    paintFloatRing({ o: '#a83a63', L: '#ffe0ea', Y: '#ff9ec4', W: '#fff7fb', y: '#d95a8a' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [2, -2, '#ffb3d1'], [3, -2, '#ff8fb8'], [4, -2, '#ff8fb8'],
        [0, -1, '#2a1f2a'], [1, -1, '#ffd166'], [2, -1, '#ff8fb8'], [3, -1, '#2a1f2a'], [4, -1, '#ffd0e2'],
        [2, 0, '#ff8fb8'], [3, 0, '#ffd0e2'], [4, 0, '#d95a8a'],
        [2, 1, '#ff8fb8'], [3, 1, '#d95a8a'],
        [2, 2, '#ff8fb8'], [3, 2, '#ffd0e2'],
        [3, 3, '#ff8fb8'], [4, 3, '#d95a8a'],
        [3, 4, '#ff8fb8'], [4, 4, '#d95a8a'],
        [2, 5, '#ff8fb8'], [3, 5, '#ff8fb8'], [2, 6, '#d95a8a']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-crocodile') {
    paintFloatRing({ o: '#2f6b3a', L: '#d6f5c9', Y: '#62c370', W: '#f6fff0', y: '#3f9a52' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [2, 1, '#4f9a58'], [3, 1, '#fffdf7'], [4, 1, '#1d1410'],
        [0, 2, '#2f6b3a'], [1, 2, '#62c370'], [2, 2, '#62c370'], [3, 2, '#fffdf7'], [4, 2, '#1d1410'], [5, 2, '#62c370'],
        [6, 2, '#4f9a58'], [8, 2, '#4f9a58'], [10, 2, '#4f9a58'],
        [0, 3, '#2f6b3a'], [1, 3, '#62c370'], [2, 3, '#8fe08f'], [3, 3, '#62c370'], [4, 3, '#3f9a52'], [5, 3, '#62c370'], [6, 3, '#3f9a52'],
        [7, 3, '#62c370'], [8, 3, '#3f9a52'], [9, 3, '#62c370'], [10, 3, '#3f9a52'],
        [0, 4, '#2f6b3a'], [1, 4, '#3f9a52'], [2, 4, '#62c370'], [3, 4, '#3f9a52'], [4, 4, '#3f9a52'],
        [1, 5, '#fffdf7'], [2, 5, '#2f6b3a'], [3, 5, '#fffdf7']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-butterfly') {
    paintFloatRing({ o: '#6b3a9a', L: '#f0d9ff', Y: '#c77dff', W: '#fff7ff', y: '#9a5ad0' }, layer);
    if (layer !== 'front') {
      const wing = [
        [1, -2, '#ffd166'], [2, -2, '#ff9f43'], [3, -2, '#ffd166'],
        [0, -1, '#6b3a9a'], [1, -1, '#ff9f43'], [2, -1, '#ffd166'], [3, -1, '#ff9f43'], [4, -1, '#ffb3d1'],
        [0, 0, '#ff9f43'], [1, 0, '#ffd166'], [2, 0, '#ffb3d1'], [3, 0, '#ff9f43'], [4, 0, '#6b3a9a'],
        [1, 1, '#ff9f43'], [2, 1, '#ffd166'], [3, 1, '#ff9f43'],
        [0, 2, '#c77dff'], [1, 2, '#ffb3d1'], [2, 2, '#c77dff'], [3, 2, '#ff9f43'],
        [0, 3, '#9a5ad0'], [1, 3, '#c77dff'], [2, 3, '#ffb3d1'], [3, 3, '#9a5ad0'],
        [1, 4, '#c77dff'], [2, 4, '#9a5ad0']
      ];
      for (const side of [0, 1]) for (const [x, y, c] of wing) P(side ? 21 - x : x, y, c);
    }
  } else if (accId === 'float-dragonfly') {
    paintFloatRing({ o: '#1f6b7a', L: '#d9fbff', Y: '#5fe0e8', W: '#f4ffff', y: '#2fa8b8' }, layer);
    if (layer !== 'front') {
      const wing = [
        [0, 0, '#1f6b7a'], [1, 0, '#5fe0e8'], [2, 0, '#d9fbff'], [3, 0, '#5fe0e8'], [4, 0, '#d9fbff'], [5, 0, '#5fe0e8'], [6, 0, '#1f6b7a'],
        [0, 1, '#2fa8b8'], [1, 1, '#d9fbff'], [2, 1, '#5fe0e8'], [3, 1, '#1f6b7a'], [4, 1, '#5fe0e8'], [5, 1, '#d9fbff'], [6, 1, '#2fa8b8'],
        [1, 2, '#1f6b7a'], [2, 2, '#5fe0e8'], [3, 2, '#d9fbff'], [4, 2, '#5fe0e8'], [5, 2, '#1f6b7a'],
        [1, 3, '#2fa8b8'], [2, 3, '#d9fbff'], [3, 3, '#5fe0e8'], [4, 3, '#2fa8b8'], [5, 3, '#1f6b7a']
      ];
      for (const side of [0, 1]) for (const [x, y, c] of wing) P(side ? 21 - x : x, y, c);
      for (const [x, y, c] of [
        [19, 0, '#2fa8b8'], [20, 0, '#5fe0e8'], [20, 1, '#1f6b7a'], [21, 1, '#5fe0e8'],
        [21, 2, '#2fa8b8'], [21, 3, '#1f6b7a'], [20, 2, '#1f6b7a']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-duck') {
    paintFloatRing({ o: '#b86b00', L: '#fff2a8', Y: '#ffd93b', W: '#fffaf0', y: '#e8a020' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [2, 0, '#ffd166'], [3, 0, '#ffe89a'], [4, 0, '#ffd166'],
        [0, 1, '#ff9f43'], [1, 1, '#ffb347'], [2, 1, '#ffd166'], [3, 1, '#2a1f2a'], [4, 1, '#ffe89a'], [5, 1, '#ffd166'],
        [2, 2, '#ffd166'], [3, 2, '#ffd166'], [4, 2, '#d9a21a'], [5, 2, '#ffd166'],
        [3, 3, '#ffd166'], [4, 3, '#d9a21a'], [21, 2, '#ffd166'], [21, 3, '#ff9f43'],
        [3, 4, '#ffd166'], [4, 4, '#d9a21a'],
        [2, 5, '#ffd166'], [3, 5, '#ffd166']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-swan') {
    paintFloatRing({ o: '#4a6b8a', L: '#ffffff', Y: '#dff4ff', W: '#ffffff', y: '#8ab8d9' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [2, -1, '#ffffff'], [3, -1, '#dff4ff'], [4, -1, '#ffffff'],
        [0, 0, '#ff9f43'], [1, 0, '#ffd166'], [2, 0, '#ffffff'], [3, 0, '#2a1f2a'], [4, 0, '#dff4ff'],
        [2, 1, '#dff4ff'], [3, 1, '#ffffff'], [4, 1, '#8ab8d9'],
        [2, 2, '#ffffff'], [3, 2, '#dff4ff'],
        [3, 3, '#ffffff'], [4, 3, '#8ab8d9'], [21, 2, '#ffffff'], [21, 3, '#dff4ff'],
        [3, 4, '#dff4ff'], [4, 4, '#ffffff'],
        [2, 5, '#ffffff'], [3, 5, '#8ab8d9']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-donut') {
    paintFloatRing({ o: '#8a4a2b', L: '#ffe0ea', Y: '#ff8fb8', W: '#fff7fb', y: '#d9a066' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [3, 4, '#43e0ff'], [8, 5, '#ffd166'], [15, 5, '#7cf27c'], [18, 4, '#b9a7ff'], [5, 6, '#ffd166'], [16, 6, '#43e0ff'],
        [10, 3, '#e63946'], [11, 3, '#e63946'], [11, 2, '#9d1c2b'], [12, 2, '#2fae5f']
      ]) P(x, y, c);
    }
    if (layer !== 'back') {
      for (const [x, y, c] of [
        [2, 8, '#43e0ff'], [6, 7, '#7cf27c'], [17, 8, '#ffd166'], [19, 7, '#b9a7ff'], [10, 9, '#43e0ff'], [14, 9, '#ffd166']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-turtle') {
    paintFloatRing({ o: '#2f5b2a', L: '#b7e08a', Y: '#5f9a3a', W: '#e8f7c8', y: '#3f6b2a' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [0, 2, '#5f9a3a'], [1, 2, '#b7e08a'], [2, 2, '#5f9a3a'], [3, 2, '#5f9a3a'],
        [0, 3, '#5f9a3a'], [1, 3, '#b7e08a'], [2, 3, '#1d1410'], [3, 3, '#3f6b2a'],
        [0, 4, '#2f5b2a'], [1, 4, '#5f9a3a'], [2, 4, '#5f9a3a'],
        [0, 5, '#5f9a3a'], [1, 5, '#5f9a3a'], [0, 6, '#3f6b2a'], [21, 2, '#5f9a3a'], [21, 3, '#3f6b2a'],
        [5, 5, '#2f5b2a'], [9, 4, '#2f5b2a'], [13, 5, '#2f5b2a'], [17, 4, '#2f5b2a']
      ]) P(x, y, c);
    }
    if (layer !== 'back') {
      for (const [x, y, c] of [[4, 8, '#2f5b2a'], [7, 7, '#2f5b2a'], [16, 7, '#2f5b2a'], [19, 8, '#2f5b2a']]) P(x, y, c);
    }
  } else if (accId === 'float-strawberry') {
    paintFloatRing({ o: '#8f1b2b', L: '#ffd0d6', Y: '#e63946', W: '#fff7fb', y: '#b32032' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [3, 1, '#2fae5f'], [4, 1, '#1f8f4a'],
        [1, 2, '#2fae5f'], [2, 2, '#1f8f4a'], [3, 2, '#7cf27c'], [4, 2, '#2fae5f'], [5, 2, '#1f8f4a'], [6, 2, '#2fae5f'], [7, 2, '#7cf27c'],
        [1, 3, '#1f8f4a'], [2, 3, '#2fae5f'], [4, 3, '#1f8f4a'], [6, 3, '#1f8f4a'], [8, 3, '#2fae5f'],
        [4, 4, '#ffe066'], [8, 5, '#ffe066'], [12, 4, '#ffe066'], [16, 5, '#ffe066'], [19, 4, '#ffe066']
      ]) P(x, y, c);
    }
    if (layer !== 'back') {
      for (const [x, y, c] of [[3, 8, '#ffe066'], [6, 7, '#ffe066'], [17, 7, '#ffe066'], [19, 8, '#ffe066'], [10, 9, '#ffe066'], [14, 9, '#ffe066']]) P(x, y, c);
    }
  } else if (accId === 'float-toucan') {
    paintFloatRing({ o: '#141821', L: '#3b4252', Y: '#222938', W: '#cbd5e1', y: '#0f131b' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [0, -2, '#ff9f1c'], [1, -2, '#ffc247'], [2, -2, '#ff9f1c'], [3, -2, '#ffd166'],
        [0, -1, '#ff8c1a'], [1, -1, '#ffe066'], [2, -1, '#ffb347'], [3, -1, '#ff9f1c'], [4, -1, '#222938'],
        [0, 0, '#ff8c1a'], [1, 0, '#ffb347'], [2, 0, '#fff2a8'], [3, 0, '#ffd166'], [4, 0, '#1d1410'], [5, 0, '#222938'],
        [0, 1, '#ff9f1c'], [1, 1, '#ffc247'], [2, 1, '#ffe066'], [3, 1, '#ffb347'], [4, 1, '#ffd166'], [5, 1, '#222938'], [6, 1, '#141821'],
        [2, 2, '#ffd166'], [3, 2, '#ffe066'], [4, 2, '#ffb347'], [5, 2, '#ffd166'], [6, 2, '#222938'],
        [2, 3, '#ffd166'], [3, 3, '#ffe066'], [4, 3, '#ffd166'], [5, 3, '#222938'],
        [3, 4, '#ffe066'], [4, 4, '#ffd166'], [5, 4, '#222938'],
        [7, 1, '#222938'], [8, 1, '#141821'], [7, 2, '#222938'], [8, 2, '#141821'], [7, 3, '#141821']
      ]) P(x, y, c);
    }
    if (layer !== 'back') {
      for (const [x, y, c] of [[2, 8, '#ffb347'], [7, 7, '#ffd166'], [16, 7, '#ffb347'], [19, 8, '#ffd166']]) P(x, y, c);
    }
  } else if (accId === 'float-whale') {
    paintFloatRing({ o: '#1f4a7a', L: '#bfe6ff', Y: '#3b8fd4', W: '#f4fbff', y: '#2a6fb0' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [19, 0, '#3b8fd4'], [20, 0, '#2a6fb0'], [21, 0, '#3b8fd4'],
        [18, 1, '#3b8fd4'], [19, 1, '#bfe6ff'], [20, 1, '#3b8fd4'], [21, 1, '#2a6fb0'],
        [18, 2, '#2a6fb0'], [19, 2, '#3b8fd4'], [20, 2, '#bfe6ff'], [21, 2, '#3b8fd4'],
        [18, 3, '#3b8fd4'], [19, 3, '#2a6fb0'],
        [2, 1, '#bfe6ff'], [3, 1, '#ffffff'], [4, 1, '#bfe6ff'], [1, 0, '#bfe6ff'], [3, 0, '#f4fbff'], [5, 0, '#bfe6ff'], [3, -1, '#f4fbff']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-unicorn') {
    paintFloatRing({ o: '#8a6bb0', L: '#fff0ff', Y: '#ffd0ea', W: '#ffffff', y: '#c9a8e8' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [4, -3, '#ffe066'], [4, -2, '#fff6b8'], [5, -2, '#ffe066'], [4, -1, '#ffd166'], [5, -1, '#ffe066'],
        [1, -1, '#ff8fb8'], [2, -1, '#ffb3d1'], [3, -1, '#c77dff'],
        [1, 0, '#c77dff'], [2, 0, '#ffffff'], [3, 0, '#ffd0ea'], [4, 0, '#ffffff'], [5, 0, '#ffd0ea'],
        [0, 1, '#ffd0ea'], [1, 1, '#ffb3d1'], [2, 1, '#ffffff'], [3, 1, '#2a1f2a'], [4, 1, '#ffffff'], [5, 1, '#c9a8e8'],
        [1, 2, '#ffb3d1'], [2, 2, '#ffffff'], [3, 2, '#ffd0ea'], [4, 2, '#ffffff'],
        [2, 3, '#c77dff'], [3, 3, '#ffffff'], [4, 3, '#c9a8e8'],
        [3, 4, '#ffffff'], [4, 4, '#ffd0ea'],
        [2, 5, '#ffffff'], [3, 5, '#c9a8e8'], [7, 5, '#ffe066'], [13, 4, '#fff6b8']
      ]) P(x, y, c);
    }
    if (layer !== 'back') {
      for (const [x, y, c] of [[10, 9, '#ffe066'], [18, 8, '#fff6b8']]) P(x, y, c);
    }
  } else if (accId === 'float-shark') {
    paintFloatRing({ o: '#2a3f5a', L: '#d9e8f5', Y: '#6b8fb0', W: '#ffffff', y: '#4a6b8a' }, layer);
    if (layer !== 'front') {
      for (const [x, y, c] of [
        [7, 0, '#6b8fb0'], [6, 1, '#6b8fb0'], [7, 1, '#4a6b8a'], [8, 1, '#6b8fb0'],
        [5, 2, '#6b8fb0'], [6, 2, '#4a6b8a'], [7, 2, '#6b8fb0'], [8, 2, '#4a6b8a'], [9, 2, '#6b8fb0'],
        [4, 3, '#6b8fb0'], [5, 3, '#6b8fb0'], [6, 3, '#6b8fb0'], [7, 3, '#6b8fb0'], [8, 3, '#6b8fb0'], [9, 3, '#4a6b8a'], [10, 3, '#6b8fb0'],
        [2, 2, '#fffdf7'], [3, 2, '#1d1410'], [4, 2, '#6b8fb0'],
        [0, 3, '#4a6b8a'], [1, 3, '#d9e8f5'], [2, 3, '#6b8fb0'], [3, 3, '#6b8fb0'], [4, 3, '#4a6b8a'],
        [0, 4, '#6b8fb0'], [1, 4, '#d9e8f5'], [2, 4, '#d9e8f5'], [3, 4, '#6b8fb0'],
        [0, 5, '#4a6b8a'], [1, 5, '#ffffff'], [2, 5, '#4a6b8a'], [3, 5, '#ffffff']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-mouse') {
    paintFloatRing({ o: '#6b5a6b', L: '#f0e0ea', Y: '#b8a8b8', W: '#fff7fb', y: '#8a7a8a' }, layer);
    if (layer !== 'front') {
      const ear = [
        [4, 0, '#b8a8b8'], [5, 0, '#b8a8b8'], [6, 0, '#8a7a8a'],
        [4, 1, '#b8a8b8'], [5, 1, '#ffb3d1'], [6, 1, '#b8a8b8'],
        [4, 2, '#8a7a8a'], [5, 2, '#b8a8b8'], [6, 2, '#8a7a8a']
      ];
      for (const side of [0, 1]) for (const [x, y, c] of ear) P(side ? 21 - x : x, y, c);
      for (const [x, y, c] of [
        [0, 4, '#8a7a8a'], [0, 5, '#b8a8b8'], [1, 5, '#8a7a8a'], [0, 6, '#b8a8b8'], [1, 6, '#ffb3d1'], [2, 6, '#8a7a8a']
      ]) P(x, y, c);
    }
  } else if (accId === 'float-dragon') {
    paintFloatRing({ o: '#4a1f3a', L: '#ffd0a8', Y: '#e63946', W: '#fff2d6', y: '#9d1c2b' }, layer);
    if (layer !== 'front') {
      const wing = [
        [0, -1, '#8f1f2b'], [1, -1, '#ff9f43'], [2, -1, '#8f1f2b'],
        [0, 0, '#9d1c2b'], [1, 0, '#ff9f43'], [2, 0, '#ffd166'], [3, 0, '#8f1f2b'], [4, 0, '#9d1c2b'],
        [0, 1, '#8f1f2b'], [1, 1, '#9d1c2b'], [2, 1, '#ff9f43'], [3, 1, '#8f1f2b'], [4, 1, '#ff9f43'], [5, 1, '#8f1f2b'],
        [1, 2, '#8f1f2b'], [2, 2, '#9d1c2b'], [3, 2, '#8f1f2b'], [4, 2, '#9d1c2b'], [5, 2, '#8f1f2b'],
        [2, 3, '#8f1f2b'], [3, 3, '#9d1c2b'], [4, 3, '#8f1f2b']
      ];
      for (const side of [0, 1]) for (const [x, y, c] of wing) P(side ? 21 - x : x, y, c);
      for (const [x, y, c] of [
        [8, 1, '#ffd166'], [9, 1, '#ffe066'], [10, 1, '#ffd166'],
        [8, 2, '#ffe066'], [9, 2, '#ff9f43'], [10, 2, '#ffe066'], [11, 2, '#ffd166'],
        [9, 3, '#ffd166'], [10, 3, '#ff9f43'], [11, 3, '#ffd166']
      ]) P(x, y, c);
    }
  }
    }

    /* --- the krill: one small canvas, painted from the sprite and a palette.
       It can wear any accessory (default: the equipped one from the saved
       state) on the same pixel grid, with three rows of headroom for ears
       and hats.  Every avatar and shop preview goes through this painter. -- */
    /* Reindeer is still the one Krill sprite.  These pixels are painted into
       that same canvas (not a second mascot), with enough headroom for the
       antlers and a high-contrast nose at both avatar and scene sizes. */
    function paintReindeerDetails(skinId, P) {
      if (skinId !== 'reindeer') return;
      const antlers = [
        [10, -2, '#f4c39c'], [11, -2, '#f4c39c'], [12, -2, '#f4c39c'],
        [11, -1, '#f4c39c'], [12, -1, '#f4c39c'], [12, 0, '#b9855e'],
        [12, 1, '#b9855e'], [13, 0, '#f4c39c'], [14, -1, '#f4c39c'],
        [15, -2, '#f4c39c'], [17, -2, '#f4c39c'], [18, -2, '#f4c39c'],
        [19, -2, '#f4c39c'], [18, -1, '#f4c39c'], [18, 0, '#b9855e'],
        [18, 1, '#b9855e'], [17, 0, '#f4c39c'], [16, -1, '#f4c39c'],
        [15, -2, '#f4c39c']
      ];
      for (const [x, y, colour] of antlers) P(x, y, colour);
      // A dark rim keeps the red nose legible against the pale muzzle.
      for (const [x, y] of [[19, 4], [20, 4], [21, 4], [19, 5], [19, 6], [20, 6], [21, 6]]) P(x, y, '#7a1f1f');
      P(20, 4, '#ff8a80'); P(20, 5, '#ff3b30'); P(21, 5, '#ff3b30'); P(20, 6, '#ff3b30'); P(21, 6, '#ff3b30');
    }
    function paintKrill(box, cell, skinId, accId) {
      const st = statusNow();
      const id = skinId || (st ? st.skins.equipped : 'krill');
      const acc = accId === undefined ? ((st && st.accessories && st.accessories.equipped) || 'none') : accId;
      const palette = KO.paletteFor(id);
      const skin = KO.skinById(id);
      const accObj = KO.accessoryById ? KO.accessoryById(acc) : null;
      const step = cell || 5;
      const padTop = 3;
      const rows = KO.SPRITE.height + padTop;
      const canvas = document.createElement('canvas');
      canvas.width = KO.SPRITE.width * step;
      canvas.height = rows * step;
      canvas.className = 'ko-avatar';
      canvas.dataset.skin = id;
      canvas.dataset.accessory = acc;
      canvas.setAttribute('role', 'img');
      const nameOf = (obj) => obj && obj.name ? (obj.name[short()] || obj.name.en) : '';
      const label = [skin ? (skin.name[short()] || skin.name.en) : 'krill'];
      if (accObj) label.push(nameOf(accObj));
      canvas.setAttribute('aria-label', label.filter(Boolean).join(' · '));
      const ctx = canvas.getContext && canvas.getContext('2d');
      if (ctx) {
        ctx.imageSmoothingEnabled = false;
        paintAccessory(acc, (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x * step, (y + padTop) * step, step, step); }, 'back');
        for (let y = 0; y < KO.SPRITE.rows.length; y += 1) {
          const line = KO.SPRITE.rows[y];
          for (let x = 0; x < line.length; x += 1) {
            const ch = line[x];
            if (ch === '.') continue;
            ctx.fillStyle = palette.colors[ch] || palette.colors['1'];
            ctx.fillRect(x * step, (y + padTop) * step, step, step);
          }
        }
        paintReindeerDetails(id, (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x * step, (y + padTop) * step, step, step); });
        if (id === 'reindeer') canvas.dataset.reindeerFeatures = 'antlers-red-nose';
        if (palette.crown) {
          const at2 = KO.SPRITE.crownAt;
          for (let y = 0; y < palette.crown.length; y += 1) {
            const line = palette.crown[y];
            for (let x = 0; x < line.length; x += 1) {
              if (line[x] !== '8') continue;
              ctx.fillStyle = palette.colors['8'];
              ctx.fillRect((at2[0] + x) * step, (at2[1] + y + padTop) * step, step, step);
            }
          }
        }
        paintAccessory(acc, (x, y, col) => { ctx.fillStyle = col; ctx.fillRect(x * step, (y + padTop) * step, step, step); }, 'front');
      }
      box.appendChild(canvas);
      return canvas;
    }

    function paintMascot(st) {
      if (!mascotEl) return;
      const state = st || {};
      const setInfo = state.activeSetInfo || null;
      const aura = setInfo
        ? { setId: setInfo.id, color: setInfo.aura || KO.DEFAULT_AURA || '#5ad1c8', rainbow: setInfo.rainbow === true }
        : (KO.auraFor ? KO.auraFor(state) : { setId: 'none', color: KO.DEFAULT_AURA || '#5ad1c8', rainbow: false });
      const setId = setInfo ? setInfo.id : (aura.setId || 'none');
      const color = (setInfo && setInfo.aura) || aura.color || KO.DEFAULT_AURA || '#5ad1c8';
      const rainbow = setInfo ? setInfo.rainbow === true : aura.rainbow === true;
      if (overlay) {
        overlay.style.setProperty('--ko-aura', color);
        if (overlay.dataset.aura !== setId) overlay.dataset.aura = setId;
        overlay.dataset.auraRainbow = rainbow ? 'true' : 'false';
      }
      const reduced = !motionOK();
      const skinId = (state.skins && state.skins.equipped) || 'krill';
      const accId = (state.accessories && state.accessories.equipped) || 'none';
      mascotEl.dataset.set = setId;
      mascotEl.dataset.aura = color;
      mascotEl.dataset.rainbow = rainbow ? 'true' : 'false';
      mascotEl.dataset.reducedMotion = reduced ? 'true' : 'false';
      mascotEl.style.setProperty('--ko-aura', color);
      mascotEl.classList.toggle('ko-mascot-rainbow', rainbow);
      mascotEl.classList.toggle('ko-mascot-reduced', reduced);
      const auraEl = mascotEl.querySelector('[data-ko="mascot-aura"]');
      if (auraEl) {
        auraEl.dataset.aura = color;
        auraEl.dataset.rainbow = rainbow ? 'true' : 'false';
        auraEl.style.setProperty('--ko-aura', color);
      }
      const box = mascotEl.querySelector('[data-ko="mascot-sprite-box"]');
      if (box && (box.dataset.skin !== skinId || box.dataset.accessory !== accId || !box.firstChild)) {
        box.textContent = '';
        const canvas = paintKrill(box, 3, skinId, accId);
        canvas.classList.add('ko-mascot-sprite');
        canvas.dataset.ko = 'mascot-sprite';
        canvas.removeAttribute('role');
        canvas.setAttribute('aria-hidden', 'true');
        box.dataset.skin = skinId;
        box.dataset.accessory = accId;
      }
      const setName = setInfo && setInfo.name ? String(setInfo.name) : '';
      const label = t('mascotAria') + (setName ? ' · ' + t('mascotAura') + ': ' + setName : '');
      mascotEl.setAttribute('aria-label', label);
      mascotEl.title = label;
    }

    /* The scene Krillion is the same sprite, with its accessory drawn on a
       second canvas and its trail painted behind it.  Coordinates are in
       sprite pixels so a skin, accessory or trail is only data, never a new
       asset. */
    function paintSceneKrill(st) {
      if (!ocean || !ocean.krill) return;
      const kr = ocean.krill;
      const state = st || {};
      const skinId = (state.skins && state.skins.equipped) || 'krill';
      const accId = (state.accessories && state.accessories.equipped) || 'none';
      const trailId = (state.trails && state.trails.equipped) || 'none';
      kr.root.dataset.skin = skinId;
      kr.root.dataset.accessory = accId;
      kr.root.dataset.trail = trailId;
      const level = Math.max(1, Math.floor(Number(state.level) || 1));
      const friendList = Array.isArray(state.friends) ? state.friends : (KO.friendsFor ? KO.friendsFor(level) : []);
      const friendsOn = friendList.filter((f) => f.unlocked === true);
      kr.root.dataset.friends = String(friendsOn.length);
      if (ocean.friends && ocean.friends.length) {
        for (const canvas of ocean.friends) {
          const id = canvas.dataset.friend;
          const info = friendList.find((f) => f.id === id);
          const unlocked = !!(info && info.unlocked === true);
          canvas.hidden = !unlocked;
          canvas.dataset.visible = unlocked ? 'true' : 'false';
          canvas.dataset.level = String(info ? info.level : '');
          const fx = ocean.friendFx && ocean.friendFx[id];
          if (fx) {
            fx.hidden = !unlocked;
            fx.dataset.visible = unlocked ? 'true' : 'false';
          }
        }
      }
      if (ocean.friendsBox) {
        ocean.friendsBox.hidden = friendsOn.length === 0;
        ocean.friendsBox.dataset.count = String(friendsOn.length);
      }
      const skin = KO.skinById(skinId) || KO.skinById('krill');
      const acc = KO.accessoryById ? KO.accessoryById(accId) : null;
      const trail = KO.trailById ? KO.trailById(trailId) : null;
      const nameOf = (obj) => obj && obj.name ? (obj.name[short()] || obj.name.en) : '';
      const label = [skin ? nameOf(skin) : 'krill'];
      if (acc) label.push(nameOf(acc));
      if (trail) label.push(nameOf(trail));
      kr.root.setAttribute('aria-label', label.filter(Boolean).join(' · '));
      const cell = 5, W = 32, H = 16, ox = 9, oy = 3;
      const setup = (canvas) => {
        canvas.width = W * cell;
        canvas.height = H * cell;
        const ctx = canvas.getContext && canvas.getContext('2d');
        if (!ctx) return null;
        ctx.imageSmoothingEnabled = false;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return ctx;
      };
      const px = (ctx, x, y, col) => {
        if (x < 0 || y < 0 || x >= W || y >= H) return;
        ctx.fillStyle = col;
        ctx.fillRect(x * cell, y * cell, cell, cell);
      };
      const trailCtx = setup(kr.trail);
      if (trailCtx) {
        const P = (x, y, col) => px(trailCtx, x, y, col);
        if (trailId === 'icy') {
          const cols = ['#bff6ff', '#6fdcff', '#eaffff', '#4ab8e8'];
          for (let i = 0; i < 18; i += 1) {
            const x = 1 + ((i * 3) % 8), y = 2 + ((i * 5) % 11);
            P(x, y, cols[i % cols.length]);
            P(x + 1, y + 1, cols[(i + 1) % cols.length]);
            if (i % 4 === 0) P(x, y + 1, '#ffffff');
          }
        } else if (trailId === 'snowflakes') {
          const cols = ['#ffffff', '#d6f6ff', '#a8ecf7'];
          for (let i = 0; i < 12; i += 1) {
            const x = 1 + ((i * 2) % 7), y = 2 + ((i * 3) % 10);
            P(x, y, cols[i % 3]); P(x + 1, y, cols[(i + 1) % 3]);
            P(x, y + 1, cols[(i + 2) % 3]); P(x + 1, y + 1, cols[i % 3]);
            if (i % 3 === 0) { P(x - 1, y, '#ffffff'); P(x + 2, y, '#ffffff'); }
          }
        } else if (trailId === 'bubbly') {
          const cols = ['#8fe6ff', '#d9f7ff', '#43b8e8'];
          for (let i = 0; i < 14; i += 1) {
            const x = 1 + ((i * 3) % 8), y = 2 + ((i * 4) % 11);
            P(x, y, cols[i % 3]); P(x + 1, y, cols[(i + 1) % 3]);
            P(x, y + 1, cols[(i + 1) % 3]); P(x + 1, y + 1, '#ffffff');
          }
        } else if (trailId === 'venomous') {
          const cols = ['#7dff4a', '#2fae5f', '#c8ff7a', '#146033'];
          for (let i = 0; i < 16; i += 1) {
            const x = 1 + ((i * 3) % 8), y = 2 + ((i * 5) % 10);
            P(x, y, cols[i % 4]); P(x, y + 1, cols[(i + 1) % 4]);
            if (i % 3 === 0) P(x + 1, y + 1, cols[(i + 2) % 4]);
          }
        } else if (trailId === 'fire') {
          const cols = ['#ffe066', '#ff8a2b', '#ff3b2b', '#c81e1e'];
          for (let i = 0; i < 18; i += 1) {
            const x = 1 + ((i * 3) % 8), y = 2 + ((i * 5) % 11);
            P(x, y, cols[i % 4]); P(x + 1, y, cols[(i + 1) % 4]);
            P(x, y + 1, cols[(i + 2) % 4]); P(x + 1, y + 1, cols[(i + 3) % 4]);
            if (i % 4 === 0) P(x + 2, y, cols[(i + 1) % 4]);
          }
        } else if (trailId === 'bat') {
          const cols = ['#8a5cff', '#c8a8ff', '#3c2470', '#1c1033'];
          for (let i = 0; i < 8; i += 1) {
            const x = 1 + ((i * 2) % 6), y = 3 + ((i * 4) % 9);
            P(x, y, cols[i % 4]); P(x + 1, y, cols[(i + 1) % 4]);
            P(x - 1, y - 1, cols[(i + 2) % 4]); P(x + 2, y - 1, cols[(i + 2) % 4]);
            P(x, y + 1, cols[(i + 3) % 4]); P(x + 1, y + 1, cols[(i + 3) % 4]);
          }
        } else if (trailId === 'dollar') {
          const cols = ['#ffe14d', '#ffb000', '#a86a00', '#fff6b8'];
          for (let i = 0; i < 9; i += 1) {
            const x = 1 + ((i * 2) % 7), y = 2 + ((i * 3) % 10);
            P(x, y, cols[i % 4]); P(x + 1, y, cols[(i + 1) % 4]);
            P(x, y + 1, cols[(i + 1) % 4]); P(x + 1, y + 1, cols[(i + 2) % 4]);
            if (i % 2 === 0) P(x, y, '#fff6b8');
          }
        } else if (trailId === 'rainbow') {
          const cols = ['#ff3b3b', '#ff9f2b', '#ffe066', '#4fe07a', '#43b8ff', '#8a6cff'];
          for (let band = 0; band < 6; band += 1) {
            for (let i = 0; i < 10; i += 1) {
              const x = 1 + ((i + band) % 8);
              const y = 2 + ((i * 2 + band * 2) % 10);
              P(x, y, cols[band]);
              if (i % 2 === 0) P(x + 1, y, cols[(band + 1) % 6]);
            }
          }
        } else if (trailId === 'sparkles') {
          const cols = ['#fff6b8', '#ff8fb8', '#8fe6ff', '#ffffff'];
          for (let i = 0; i < 10; i += 1) {
            const x = 1 + ((i * 3) % 8), y = 2 + ((i * 5) % 10), c = cols[i % 4];
            P(x, y, c); P(x - 1, y, c); P(x + 1, y, c); P(x, y - 1, c); P(x, y + 1, c);
            if (i % 3 === 0) { P(x - 1, y - 1, '#ffffff'); P(x + 1, y + 1, '#ffffff'); }
          }
        } else if (trailId === 'lightning') {
          const cols = ['#fff6b8', '#ffe066', '#43b8ff'];
          for (let b = 0; b < 3; b += 1) {
            let x = 2 + b * 3;
            for (let y = 2; y <= 12; y += 1) {
              P(x, y, cols[(y + b) % 3]);
              if (y % 3 === 0) x += (y % 2 ? 1 : -1);
              if (x < 1) x = 1; if (x > 8) x = 8;
              if (y % 4 === 1) P(x + 1, y, '#ffffff');
            }
          }
        } else if (trailId === 'petals') {
          const cols = ['#ff8fb8', '#ffb6d5', '#ff4f8a', '#ffe066'];
          for (let i = 0; i < 10; i += 1) {
            const x = 1 + ((i * 2) % 7), y = 2 + ((i * 3) % 9), c = cols[i % 4];
            P(x, y, c); P(x + 1, y, cols[(i + 1) % 4]); P(x, y + 1, cols[(i + 2) % 4]);
            if (i % 2 === 0) { P(x + 2, y + 1, '#ffe066'); P(x + 1, y + 2, c); }
          }
        } else if (trailId === 'ink') {
          const cols = ['#1a1230', '#2c2050', '#5b3fa8', '#0b0718'];
          for (let i = 0; i < 12; i += 1) {
            const x = 1 + ((i * 3) % 7), y = 2 + ((i * 4) % 10);
            P(x, y, cols[i % 4]); P(x + 1, y, cols[(i + 1) % 4]); P(x, y + 1, cols[(i + 2) % 4]);
            P(x + 1, y + 1, cols[(i + 3) % 4]); if (i % 3 === 0) P(x + 2, y, '#8a6cff');
          }
        } else if (trailId === 'aurora') {
          const cols = ['#4fe07a', '#43e0ff', '#8a6cff', '#ff8fb8', '#b6ffd0'];
          for (let x = 1; x <= 8; x += 1) {
            for (let y = 2; y <= 12; y += 1) {
              const wave = (x * 3 + y * 2) % 7;
              if (wave < 4) P(x, y, cols[(Math.floor(y / 2) + x) % cols.length]);
            }
          }
        } else if (trailId === 'firefly') {
          const glow = ['#fff6b8', '#ffe066', '#c8ff7a', '#7ac13f'];
          for (let i = 0; i < 9; i += 1) {
            const x = 1 + ((i * 2) % 7), y = 2 + ((i * 4) % 10), c = glow[i % 3];
            P(x, y, c);
            if (i % 2 === 0) { P(x, y - 1, glow[(i + 1) % 3]); P(x + 1, y, glow[(i + 2) % 3]); }
            if (i % 3 === 0) { P(x - 1, y, '#7ac13f'); P(x + 1, y + 1, '#3f7a1f'); }
          }
        }
      }
      const accBackCtx = setup(kr.accBack);
      if (accBackCtx) {
        paintAccessory(accId, (x, y, col) => px(accBackCtx, ox + x, oy + 2 + y, col), 'back');
      }
      const spriteCtx = setup(kr.sprite);
      if (spriteCtx) {
        const palette = KO.paletteFor(skinId);
        const bodyTop = oy + 2;
        for (let y = 0; y < KO.SPRITE.rows.length; y += 1) {
          const line = KO.SPRITE.rows[y];
          for (let x = 0; x < line.length; x += 1) {
            const ch = line[x];
            if (ch === '.') continue;
            px(spriteCtx, ox + x, bodyTop + y, palette.colors[ch] || palette.colors['1']);
          }
        }
        paintReindeerDetails(skinId, (x, y, col) => px(spriteCtx, ox + x, bodyTop + y, col));
        if (skinId === 'reindeer') kr.sprite.dataset.reindeerFeatures = 'antlers-red-nose';
        if (palette.crown) {
          const at = KO.SPRITE.crownAt;
          for (let y = 0; y < KO.SPRITE.crown.length; y += 1) {
            const line = KO.SPRITE.crown[y];
            for (let x = 0; x < line.length; x += 1) {
              if (line[x] !== '8') continue;
              px(spriteCtx, ox + at[0] + x, oy + at[1] + y, palette.colors['8']);
            }
          }
        }
      }
      const accCtx = setup(kr.acc);
      if (accCtx) {
        paintAccessory(accId, (x, y, col) => px(accCtx, ox + x, oy + 2 + y, col), 'front');
      }
      const asleep = state.asleep === true;
      asleepNow = asleep;
      if (kr.root) {
        kr.root.classList.toggle('ko-krillion-sleep', asleep);
        kr.root.dataset.sleep = asleep ? 'true' : 'false';
      }
      if (kr.zzz) kr.zzz.hidden = !asleep;
      if (kr.interest) {
        const interestOn = state.interestUnlocked === true && state.interestActive === true;
        kr.interest.hidden = !interestOn;
        kr.interest.textContent = interestOn ? (asleep ? t('interestPaused') : interestLineText(state)) : '';
      }
      const kp = Math.max(0, Number(state.kp) || 0);
      const nextInfo = state.next;
      let fillFrac = nextInfo && Number(nextInfo.span) > 0
        ? Math.max(0, Math.min(1, Number(nextInfo.have) / Number(nextInfo.span))) : 1;
      if (kpFx) fillFrac = clamp(kpFxCurrent(), 0, 1);
      if (kr.lv) {
        const hidden = mode === 'shop' || drawerOpen === true;
        kr.lv.hidden = hidden;
        kr.lv.dataset.level = String(level);
        kr.lv.dataset.kp = String(kp);
        kr.lv.dataset.fill = fillFrac.toFixed(4);
        if (kr.lvText) kr.lvText.textContent = tf('levelBadge', { n: num(level) });
        if (kr.lvFill) {
          kr.lvFill.style.width = (fillFrac * 100).toFixed(1) + '%';
          kr.lvFill.dataset.fill = fillFrac.toFixed(4);
        }
        if (kr.lvBar) {
          kr.lvBar.dataset.fill = fillFrac.toFixed(4);
          kr.lvBar.dataset.level = String(level);
        }
        const leveled = sceneLevelPrev !== null && level > sceneLevelPrev;
        sceneLevelPrev = level;
        if (leveled && !hidden) {
          kr.lv.classList.remove('ko-krill-lv-pop');
          void kr.lv.offsetWidth;
          kr.lv.classList.add('ko-krill-lv-pop');
          if (sceneLevelPopTimer !== null) clearTimeout(sceneLevelPopTimer);
          sceneLevelPopTimer = setTimeout(() => {
            sceneLevelPopTimer = null;
            if (ocean && ocean.krill && ocean.krill.lv) ocean.krill.lv.classList.remove('ko-krill-lv-pop');
          }, 600);
        }
      }
    }

    /* --- pixel-art sprites (one canvas pixel per art pixel, scaled by CSS
       with image-rendering:pixelated).  No per-frame canvas painting. ------- */
    const PAL = {
      island: { '#': '#0b2230', W: '#f4efe2', R: '#c8323c', r: '#8f2732', Y: '#ffe07a', G: '#4fa85a', g: '#2f7c44', b: '#1c3a4a', d: '#102530', s: '#e8cf8a', S: '#c9a95c', n: '#8a5a2e', N: '#5a3a1c' },
      boat: { r: '#ff3b4e', R: '#a51f32', m: '#4a2c1a', W: '#f4ead2', w: '#d8c7a2', b: '#7a4b2a', d: '#3a2114' },
      buoy: { r: '#ff3b4e', R: '#a51f32', w: '#f4efe2', m: '#3a2114', d: '#1c2a33' },
      fish: { b: '#5fc8e0', l: '#a8ecf7', d: '#0c2a3a', t: '#3aa4c2' },
      jelly: { j: '#e39bff', l: '#f6d2ff', t: '#b578d8' },
      angler: { b: '#356f82', l: '#6aa9b8', d: '#0a1c26', y: '#ffe07a', Y: '#fff6b8', m: '#2a4a55', t: '#234c5a' },
      squid: { s: '#79b8ac', l: '#a8ddd0', d: '#0c2420' },
      whale: { b: '#2d5c70', l: '#4d8498', d: '#0a1a24' },
      shrimp: { s: '#ff9d7a', l: '#ffd0b8', d: '#5a2218' },
      crab: { c: '#ff6b5f', l: '#ffb3a6', d: '#5a1c1c' },
      turtle: { g: '#6fc48a', l: '#b8e8c2', d: '#1f4a32', s: '#8fbf7a' },
      shark: { s: '#7f9fb0', l: '#cfe3ec', d: '#1c2c3a', w: '#ffffff' },
      eel: { e: '#7fd6a8', l: '#b8f0d0', d: '#163a2a' },
      eye: { '#': '#b9ffd0', o: '#39d68a' }
    };
    const SPR = {
      island: [
        '....................g...........................',
        '.................gg.G.gg........................',
        '.........g......gGGgGgGGg.......................',
        '......gg.G.gg...GggGGGggG....g..................',
        '.....gGGgGgGGg..gGGgGgGGg.gg.G.gg..#.YY.#.......',
        '.....GggGGGggG..G..G.G..GgGGgGgGGg.##YY.#.......',
        '.....gGGgGgGGg.....nn....GggGGGggG..#Rr#........',
        '.....G..G.G..G.....NNn...gGGgGgGGg...Rr.........',
        '.........n.nN......nN....G..G.G..G...WW.........',
        '........N.nnN......nN......nNn.......WW.........',
        '...........nN......nN......nN.n......Rr.........',
        '..........nN........nN......nN.......Rr.........',
        '..........nN........nN......nN.......WW.........',
        '..........nN........nN......nN.......WW.........',
        '..........nN........nN......nN.......Rr.........',
        '.........nNG.....G..nN...G...nN.G...GRr.........',
        '.........nN.....G...nN..G....nNG...G.WW.........',
        '...................GGGGGGGGGG........WW.........',
        '........GGGGGGGGGGGGGGGGGGGGGGGGGGGGrRrr........',
        '......GGGGGGGGGGGGGggggggggggGGGGGGGGGGGGG......',
        '......GGgggggggggggSSSSSSSSSSgggggggggggGG......',
        '......ggSSSSSSSSSSSssssssssssSSSSSSSSSSSgg......',
        '......bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb......',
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
      shrimp: [
        '....ss......',
        '...slss.....',
        '..slsssss...',
        '.sssssdsss..',
        '..sssssss...',
        '...s.s.s....',
        '..s.s.s.s...',
        '............'
      ],
      crab: [
        '..c........c..',
        '...c......c...',
        '..cccccccccc..',
        '.clcccccccccc.',
        '.ccdcccccdcc..',
        '..cccccccccc..',
        '..c.c.cc.c.c..',
        '.c..c....c..c.',
        '..............'
      ],
      turtle: [
        '....gggggg......',
        '...gllggggg.....',
        '..gggggggggg....',
        '.ggdggdggdggg...',
        '.gggggggggggg...',
        '..gggggggggg....',
        '...s..s..s......',
        '..s..s..s.......',
        '................'
      ],
      shark: [
        '.....s..............',
        '....sss.............',
        '...sssssssssss......',
        '..ssssssssssssss....',
        '.ssdsssssssssssss...',
        '.sssssssssssssssss..',
        '..ssssssssssssss....',
        '....s...s...s.......'
      ],
      eel: [
        '....eeeeeeee......',
        '..eeeeeeeeeeee....',
        '.eedeeeeeeeeeeee..',
        '..eeeeeeeeeeeeee..',
        '....ee.ee..ee.....',
        '..................'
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

    /* v19-53 layered ocean: three pixel canvases drawn once and moved by
       paintSea at different parallax rates, so the sea visibly passes in
       layers as the Krillion sinks. */
    function oceanLayerCanvas(kind) {
      const w = 360, h = 1700;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.className = 'ko-ocean-layer ko-layer-' + kind;
      c.dataset.ko = 'ocean-layer';
      c.dataset.layer = kind;
      c.setAttribute('aria-hidden', 'true');
      const ctx = c.getContext && c.getContext('2d');
      if (!ctx) return c;
      ctx.imageSmoothingEnabled = false;
      let s = kind === 'far' ? 91021 : kind === 'mid' ? 48211 : 7733;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      if (kind === 'far') {
        const cols = ['#081c28', '#0b2432', '#0f2d3d', '#14394c', '#1b4a60', '#0a1a24'];
        for (let y = 0; y < h; y += 1) {
          const left = 44 + Math.round(18 * Math.sin(y / 95) + 9 * Math.sin(y / 37 + 1.3) + rnd() * 7);
          const right = 40 + Math.round(16 * Math.sin(y / 83 + 2) + 8 * Math.sin(y / 31) + rnd() * 7);
          for (let x = 0; x < left; x += 1) {
            let col = cols[Math.min(4, Math.floor((x / Math.max(1, left)) * 5 + rnd() * 0.8))];
            if (rnd() < 0.03) col = '#24566a';
            ctx.fillStyle = col; ctx.fillRect(x, y, 1, 1);
          }
          for (let x = 0; x < right; x += 1) {
            let col = cols[Math.min(4, Math.floor((x / Math.max(1, right)) * 5 + rnd() * 0.8))];
            if (rnd() < 0.03) col = '#24566a';
            ctx.fillStyle = col; ctx.fillRect(w - 1 - x, y, 1, 1);
          }
          if (y % 90 < 2) { ctx.fillStyle = '#1f4d60'; ctx.fillRect(0, y, left, 1); ctx.fillRect(w - right, y, right, 1); }
        }
        /* A few far ruined towers on canyon ledges. */
        for (let i = 0; i < 9; i += 1) {
          const rx = 54 + Math.floor(rnd() * 30), ry = 180 + i * 170 + Math.floor(rnd() * 60), rw = 12 + Math.floor(rnd() * 16), rh = 30 + Math.floor(rnd() * 50);
          ctx.fillStyle = '#0c2634'; ctx.fillRect(rx, ry, rw, rh);
          ctx.fillStyle = '#153d50'; ctx.fillRect(rx + 2, ry + 3, 2, rh - 6); ctx.fillRect(rx + rw - 5, ry + 3, 2, rh - 6);
          ctx.fillStyle = '#07141c'; ctx.fillRect(rx + Math.floor(rw / 2) - 2, ry + rh - 12, 4, 12);
        }
      } else if (kind === 'mid') {
        const greens = ['#0b3f3c', '#10524a', '#176858', '#1f7e68', '#0a3434'];
        for (let i = 0; i < 26; i += 1) {
          const bx = 10 + Math.floor(rnd() * (w - 20));
          const top = Math.floor(rnd() * h * 0.75), len = 150 + Math.floor(rnd() * 360);
          const amp = 5 + rnd() * 9, ph = rnd() * 6.28;
          for (let y = 0; y < len; y += 1) {
            const yy = top + y;
            if (yy >= h) break;
            const xx = Math.round(bx + Math.sin(y / 30 + ph) * amp + Math.sin(y / 11 + ph) * 2);
            ctx.fillStyle = greens[Math.floor(rnd() * greens.length)];
            ctx.fillRect(xx, yy, 2, 2);
            if (y % 18 === 0) { ctx.fillStyle = greens[(i + 1) % greens.length]; ctx.fillRect(xx + 2, yy + 1, 7, 2); ctx.fillRect(xx - 6, yy + 9, 6, 2); }
          }
        }
        for (let i = 0; i < 8; i += 1) {
          const rx = rnd() < 0.5 ? 8 + Math.floor(rnd() * 26) : w - 38 + Math.floor(rnd() * 26), ry = 80 + i * 190 + Math.floor(rnd() * 80);
          const rw = 16 + Math.floor(rnd() * 20), rh = 46 + Math.floor(rnd() * 80);
          ctx.fillStyle = '#0c2733'; ctx.fillRect(rx, ry, rw, rh);
          ctx.fillStyle = '#1a4557'; ctx.fillRect(rx + 2, ry + 4, 2, rh - 8);
          ctx.fillStyle = '#2a6174'; ctx.fillRect(rx + 2, ry + 4, 1, 6);
        }
        for (let i = 0; i < 34; i += 1) {
          const bx = Math.floor(rnd() * w), by = Math.floor(rnd() * h), r = 1 + Math.floor(rnd() * 2);
          ctx.fillStyle = 'rgba(180,235,250,.30)'; ctx.fillRect(bx, by, r + 1, r + 1);
          ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(bx, by, 1, 1);
        }
      } else {
        const cols = ['#05131c', '#081c28', '#0b2432', '#102f3e'];
        for (let y = 0; y < h; y += 1) {
          const left = 16 + Math.round(12 * Math.sin(y / 140 + 0.5) + 8 * Math.sin(y / 53) + rnd() * 6);
          const right = 18 + Math.round(12 * Math.sin(y / 121 + 2.2) + 7 * Math.sin(y / 47) + rnd() * 6);
          for (let x = 0; x < left; x += 1) { ctx.fillStyle = cols[Math.min(3, Math.floor((x / Math.max(1, left)) * 4 + rnd() * 0.7))]; ctx.fillRect(x, y, 1, 1); }
          for (let x = 0; x < right; x += 1) { ctx.fillStyle = cols[Math.min(3, Math.floor((x / Math.max(1, right)) * 4 + rnd() * 0.7))]; ctx.fillRect(w - 1 - x, y, 1, 1); }
        }
        /* Near ancient structures: broken columns and lintels along the edges. */
        for (let i = 0; i < 10; i += 1) {
          const side = i % 2 === 0;
          const rx = side ? 8 + Math.floor(rnd() * 22) : w - 42 + Math.floor(rnd() * 22);
          const ry = 100 + i * 158 + Math.floor(rnd() * 50);
          const rh = 54 + Math.floor(rnd() * 70);
          ctx.fillStyle = '#071821'; ctx.fillRect(rx, ry, 18, rh);
          ctx.fillStyle = '#0f2b39'; ctx.fillRect(rx + 3, ry + 4, 3, rh - 8); ctx.fillRect(rx + 12, ry + 4, 3, rh - 8);
          ctx.fillStyle = '#174456'; ctx.fillRect(rx - 3, ry, 24, 5); ctx.fillRect(rx - 3, ry + rh - 5, 24, 5);
          ctx.fillStyle = '#1d5a4a'; ctx.fillRect(rx + 5, ry + 8, 2, 4); ctx.fillRect(rx + 13, ry + 20, 2, 3);
        }
      }
      return c;
    }

    function ruinCanvas(kind, seed) {
      const w = 72, h = 88;
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.className = 'ko-ruin ko-ruin-' + kind;
      c.setAttribute('aria-hidden', 'true');
      const ctx = c.getContext && c.getContext('2d');
      if (!ctx) return c;
      ctx.imageSmoothingEnabled = false;
      const stone = '#1d3543', dark = '#0b1e29', light = '#3a6579', hi = '#5d93a8', moss = '#1f5a4b', rune = '#7fe3d4';
      const px = (x, y, ww, hh, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, ww, hh); };
      let s = (seed || 1) >>> 0;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      /* Shared stepped plinth with moss and barnacles. */
      px(6, 78, 60, 6, dark); px(10, 74, 52, 5, stone); px(14, 71, 44, 4, dark);
      for (let i = 0; i < 14; i += 1) { const x = 8 + Math.floor(rnd() * 56), y = 72 + Math.floor(rnd() * 10); px(x, y, 2, 2, rnd() < 0.5 ? moss : light); }
      if (kind === 'temple') {
        px(16, 26, 40, 45, stone); px(20, 22, 32, 5, dark); px(12, 18, 48, 5, light);
        px(18, 14, 36, 5, dark); px(24, 9, 24, 5, light); px(30, 5, 12, 4, stone);
        for (let i = 0; i < 4; i += 1) { px(19 + i * 10, 28, 5, 43, dark); px(20 + i * 10, 29, 2, 41, light); }
        px(31, 48, 10, 23, dark); px(34, 52, 4, 19, '#06131b');
        px(32, 40, 8, 3, rune); px(35, 42, 2, 4, rune);
      } else if (kind === 'arch') {
        px(14, 30, 12, 42, stone); px(46, 30, 12, 42, stone);
        px(14, 30, 4, 42, light); px(46, 30, 4, 42, light);
        px(14, 20, 44, 12, dark); px(18, 16, 36, 6, stone);
        px(24, 36, 24, 36, '#06131b'); px(28, 28, 16, 6, dark); px(30, 24, 12, 5, light);
        px(34, 18, 4, 4, rune); px(26, 42, 3, 3, rune); px(43, 42, 3, 3, rune);
      } else if (kind === 'columns') {
        for (let i = 0; i < 3; i += 1) {
          const x = 14 + i * 17, top = 24 + (i === 1 ? 10 : 0);
          px(x, top, 9, 74 - top, stone); px(x + 1, top + 2, 2, 70 - top, light);
          px(x - 2, top, 13, 4, dark); px(x - 2, 70, 13, 4, dark);
          if (i === 1) px(x - 4, 16, 17, 8, dark);
          for (let k = 0; k < 4; k += 1) px(x + 3, top + 12 + k * 13, 2, 3, moss);
        }
        px(8, 32, 12, 4, dark); px(52, 22, 12, 4, dark);
      } else if (kind === 'obelisk') {
        px(28, 10, 16, 64, stone); px(30, 8, 12, 3, light); px(32, 4, 8, 4, dark);
        px(32, 16, 3, 54, light); px(40, 16, 2, 54, dark);
        for (let i = 0; i < 7; i += 1) { px(34, 20 + i * 7, 5, 2, i % 2 ? moss : rune); px(37, 23 + i * 7, 2, 2, dark); }
        px(22, 72, 28, 5, dark); px(18, 77, 36, 4, stone);
      } else if (kind === 'statue') {
        px(24, 18, 24, 28, stone); px(28, 12, 16, 8, light); px(30, 8, 12, 5, dark);
        px(30, 22, 4, 6, dark); px(38, 22, 4, 6, dark); px(31, 23, 2, 3, rune); px(39, 23, 2, 3, rune);
        px(32, 34, 8, 3, dark); px(26, 46, 20, 26, stone); px(30, 50, 12, 22, dark);
        px(16, 56, 10, 22, stone); px(46, 56, 10, 22, stone);
        px(34, 38, 4, 8, moss); px(28, 64, 3, 3, rune); px(41, 64, 3, 3, rune);
      } else {
        px(10, 24, 52, 50, stone); px(14, 20, 44, 6, light); px(18, 14, 36, 7, dark);
        px(26, 40, 20, 34, '#06131b'); px(30, 34, 12, 7, dark);
        px(22, 28, 4, 4, rune); px(46, 28, 4, 4, rune); px(34, 18, 4, 5, rune);
        px(34, 46, 4, 20, rune); px(30, 60, 12, 3, rune);
        px(8, 70, 56, 5, dark);
      }
      for (let i = 0; i < 22; i += 1) {
        const x = 10 + Math.floor(rnd() * 52), y = 10 + Math.floor(rnd() * 66);
        px(x, y, 1 + Math.floor(rnd() * 2), 1, rnd() < 0.55 ? light : dark);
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
      const iceCrystals = el('div', 'ko-ice-crystals');
      iceCrystals.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 4; i += 1) iceCrystals.appendChild(el('span', 'ko-ice-crystal ko-ice-crystal-' + i));
      overlay.appendChild(iceCrystals);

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
      const turtleFloat = pxCanvas(SPR.turtle, PAL.turtle, 'ko-turtle-float');
      surface.appendChild(island); surface.appendChild(boat); surface.appendChild(buoy); surface.appendChild(turtleFloat);
      const waterline = el('div', 'ko-waterline');
      waterline.style.backgroundImage = 'url(' + (tileData('bubble') || '') + ')';
      surface.appendChild(waterline);
      world.appendChild(surface);

      /* v19-53: three parallax ocean layers (far canyon, mid kelp, near
         ruins) live inside the world so they scroll with the descent while
         each layer moves at its own speed (see paintSea). */
      const oceanLayers = {
        far: oceanLayerCanvas('far'),
        mid: oceanLayerCanvas('mid'),
        near: oceanLayerCanvas('near')
      };
      world.appendChild(oceanLayers.far);
      world.appendChild(oceanLayers.mid);
      world.appendChild(oceanLayers.near);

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
      critter(SPR.fish, PAL.fish, 'ko-fish', 160, '9%');
      critter(SPR.fish, PAL.fish, 'ko-fish2', 290, '68%');
      critter(SPR.jelly, PAL.jelly, 'ko-jelly', 700, '7%');
      critter(SPR.jelly, PAL.jelly, 'ko-jelly2', 1500, '76%');
      critter(SPR.whale, PAL.whale, 'ko-whale', 2400, '4%');
      critter(SPR.angler, PAL.angler, 'ko-angler', 3200, '72%');
      critter(SPR.squid, PAL.squid, 'ko-squid', 4200, '8%');
      critter(SPR.jelly, PAL.jelly, 'ko-jelly3', 5200, '78%');
      /* Extra critters unlocked by Krillion level (addendum 24).  Created
         once at open; paintSea only flips data-visible/opacity, no per-frame
         DOM work and no extra timers.  Level 1 shows none of them. */
      const lively = [];
      const livelyCritter = (rows, pal, cls, depth, left, minLevel) => {
        const c = critter(rows, pal, 'ko-lively-crit ' + cls, depth, left);
        c.dataset.ko = 'lively-critter';
        c.dataset.level = String(minLevel);
        c.dataset.visible = 'false';
        c.style.opacity = '0';
        lively.push(c);
        return c;
      };
      livelyCritter(SPR.fish, PAL.fish, 'ko-lively-fish', 180, '31%', 2);
      livelyCritter(SPR.jelly, PAL.jelly, 'ko-lively-jelly', 620, '55%', 3);
      livelyCritter(SPR.shrimp, PAL.shrimp, 'ko-lively-shrimp', 420, '20%', 4);
      livelyCritter(SPR.crab, PAL.crab, 'ko-lively-crab', 380, '80%', 5);
      livelyCritter(SPR.fish, PAL.fish, 'ko-lively-fish2', 900, '48%', 6);
      livelyCritter(SPR.turtle, PAL.turtle, 'ko-lively-turtle', 1100, '15%', 7);
      livelyCritter(SPR.shark, PAL.shark, 'ko-lively-shark', 1300, '62%', 10);
      livelyCritter(SPR.eel, PAL.eel, 'ko-lively-eel', 2800, '88%', 13);
      livelyCritter(SPR.jelly, PAL.jelly, 'ko-lively-jelly2', 3600, '40%', 16);
      livelyCritter(SPR.angler, PAL.angler, 'ko-lively-angler', 3800, '52%', 20);
      const details = [];
      const detailCritter = (rows, pal, cls, depth, left, index) => {
        const c = critter(rows, pal, 'ko-detail ' + cls, depth, left);
        c.dataset.ko = 'detail-critter';
        c.dataset.index = String(index);
        c.style.opacity = '0';
        c.dataset.visible = 'false';
        details.push(c);
        return c;
      };
      detailCritter(SPR.fish, PAL.fish, 'ko-detail-1', 250, '34%', 1);
      detailCritter(SPR.jelly, PAL.jelly, 'ko-detail-2', 900, '58%', 2);
      detailCritter(SPR.fish, PAL.fish, 'ko-detail-3', 1500, '46%', 3);
      detailCritter(SPR.angler, PAL.angler, 'ko-detail-4', 3600, '24%', 4);
      detailCritter(SPR.squid, PAL.squid, 'ko-detail-5', 4500, '62%', 5);
      world.appendChild(life);

      /* v19-53: ancient structures deep down. Each ruin is pinned to a real
         depth in the world, so it passes the Krillion as that depth is
         reached; shallow dives never show them. */
      const ruinsBox = el('div', 'ko-ruins');
      ruinsBox.dataset.ko = 'ancient-ruins';
      ruinsBox.setAttribute('aria-hidden', 'true');
      const ruinSpecs = [
        { depth: 1800, left: '8%', kind: 'arch', seed: 101 },
        { depth: 2800, left: '62%', kind: 'temple', seed: 211 },
        { depth: 3800, left: '14%', kind: 'columns', seed: 307 },
        { depth: 4800, left: '68%', kind: 'obelisk', seed: 401 },
        { depth: 5800, left: '6%', kind: 'statue', seed: 503 },
        { depth: 6500, left: '60%', kind: 'gate', seed: 601 }
      ];
      const ruins = [];
      for (const spec of ruinSpecs) {
        const rc = ruinCanvas(spec.kind, spec.seed);
        rc.dataset.ko = 'ancient-structure';
        rc.dataset.depth = String(spec.depth);
        rc.dataset.kind = spec.kind;
        rc.dataset.visible = 'false';
        rc.style.top = depthTop(spec.depth);
        rc.style.left = spec.left;
        rc.style.opacity = '0';
        ruinsBox.appendChild(rc);
        ruins.push(rc);
      }
      world.appendChild(ruinsBox);

      const pills = el('div', 'ko-pills');
      pills.dataset.ko = 'pills';
      overlay.appendChild(world);

      /* The Krillion itself swims in the scene, wearing its skin, accessory
         and trail, bobbing gently and blowing pixel bubbles from its mouth. */
      const sceneKrill = el('div', 'ko-scene-krill');
      sceneKrill.dataset.ko = 'dive-krill';
      sceneKrill.dataset.skin = 'krill';
      sceneKrill.dataset.accessory = 'none';
      sceneKrill.dataset.trail = 'none';
      sceneKrill.setAttribute('role', 'img');
      const sceneTrail = document.createElement('canvas');
      sceneTrail.className = 'ko-scene-trail';
      sceneTrail.dataset.ko = 'dive-trail';
      sceneTrail.setAttribute('aria-hidden', 'true');
      const sceneBob = el('div', 'ko-krill-bob');
      const sceneSprite = document.createElement('canvas');
      sceneSprite.className = 'ko-scene-sprite';
      sceneSprite.dataset.ko = 'dive-sprite';
      sceneSprite.setAttribute('aria-hidden', 'true');
      const sceneAccBack = document.createElement('canvas');
      sceneAccBack.className = 'ko-scene-accessory-back';
      sceneAccBack.dataset.ko = 'dive-accessory-back';
      sceneAccBack.setAttribute('aria-hidden', 'true');
      const sceneAcc = document.createElement('canvas');
      sceneAcc.className = 'ko-scene-accessory';
      sceneAcc.dataset.ko = 'dive-accessory';
      sceneAcc.setAttribute('aria-hidden', 'true');
      sceneBob.appendChild(sceneAccBack);
      sceneBob.appendChild(sceneSprite);
      sceneBob.appendChild(sceneAcc);
      const sceneMouth = el('div', 'ko-krill-mouth');
      sceneMouth.dataset.ko = 'dive-mouth';
      sceneMouth.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 6; i += 1) {
        const b = el('i', 'ko-mouth-bubble');
        b.style.setProperty('--i', String(i));
        sceneMouth.appendChild(b);
      }
      sceneKrill.appendChild(sceneTrail);
      sceneKrill.appendChild(sceneBob);
      sceneKrill.appendChild(sceneMouth);
      const sceneSpeech = el('div', 'ko-krill-speech');
      sceneSpeech.dataset.ko = 'krill-speech';
      sceneSpeech.hidden = true;
      sceneSpeech.textContent = t('blub');
      sceneKrill.appendChild(sceneSpeech);
      const blubBubbles = [];
      const blubDx = [-34, -20, -8, 12, 28], blubDy = [-38, -54, -46, -58, -42];
      for (let i = 0; i < 5; i += 1) {
        const b = el('i', 'ko-blub-bubble');
        b.dataset.ko = 'blub-bubble';
        b.style.setProperty('--i', String(i));
        b.style.setProperty('--dx', blubDx[i] + 'px');
        b.style.setProperty('--dy', blubDy[i] + 'px');
        b.hidden = true;
        sceneKrill.appendChild(b);
        blubBubbles.push(b);
      }
      const sceneHit = el('div', 'ko-krill-hit');
      sceneHit.dataset.ko = 'krill-hit';
      sceneHit.setAttribute('aria-hidden', 'true');
      sceneHit.addEventListener('pointerdown', onKrillTap);
      sceneKrill.appendChild(sceneHit);
      sceneKrill.addEventListener('pointerdown', onKrillTap);
      const sceneZzz = el('div', 'ko-krill-zzz');
      sceneZzz.dataset.ko = 'krill-zzz';
      sceneZzz.setAttribute('aria-hidden', 'true');
      for (let i = 0; i < 3; i += 1) sceneZzz.appendChild(el('span', 'ko-zzz z' + (i + 1), i === 0 ? 'Z' : 'z'));
      sceneKrill.appendChild(sceneZzz);
      const sceneLv = el('div', 'ko-krill-lv');
      sceneLv.dataset.ko = 'krill-level';
      sceneLv.setAttribute('aria-hidden', 'true');
      const sceneLvText = el('span', 'ko-krill-lv-text', '');
      sceneLvText.dataset.ko = 'krill-level-text';
      const sceneKpBar = el('div', 'ko-krill-kpbar');
      sceneKpBar.dataset.ko = 'krill-kpbar';
      const sceneKpFill = el('i', 'ko-krill-kpfill');
      sceneKpFill.dataset.ko = 'krill-kpfill';
      sceneKpBar.appendChild(sceneKpFill);
      const sceneInterest = el('span', 'ko-krill-interest ko-interest-line', '');
      sceneInterest.dataset.ko = 'scene-interest';
      sceneInterest.hidden = true;
      sceneLv.appendChild(sceneLvText);
      sceneLv.appendChild(sceneKpBar);
      sceneLv.appendChild(sceneInterest);
      sceneKrill.appendChild(sceneLv);
      /* Krill friends (addendum 37): derived from Krillion level, no save
         fields.  They are canvases created once and toggled by paintSceneKrill. */
      const friendsBox = el('div', 'ko-friends');
      friendsBox.dataset.ko = 'krill-friends';
      friendsBox.setAttribute('aria-hidden', 'true');
      const friends = [];
      const friendFx = {};
      const addFriend = (id, rows, pal, cls) => {
        const c = pxCanvas(rows, pal, 'ko-friend ko-friend-' + id + ' ' + cls);
        c.dataset.ko = 'krill-friend';
        c.dataset.friend = id;
        c.dataset.visible = 'false';
        c.hidden = true;
        friendsBox.appendChild(c);
        friends.push(c);
      };
      const addFriendFx = (id, parts) => {
        const fx = el('span', 'ko-friend-fx ko-fx-' + id);
        fx.dataset.ko = 'friend-help';
        fx.dataset.friend = id;
        fx.dataset.visible = 'false';
        fx.hidden = true;
        fx.setAttribute('aria-hidden', 'true');
        for (const part of parts) {
          const dot = el('i', 'ko-fx-dot ' + part);
          dot.setAttribute('aria-hidden', 'true');
          fx.appendChild(dot);
        }
        friendsBox.appendChild(fx);
        friendFx[id] = fx;
      };
      addFriend('fish', SPR.fish, PAL.fish, 'ko-friend-fish');
      addFriend('shrimp', SPR.shrimp, PAL.shrimp, 'ko-friend-shrimp');
      addFriend('crab', SPR.crab, PAL.crab, 'ko-friend-crab');
      addFriend('jelly', SPR.jelly, PAL.jelly, 'ko-friend-jelly');
      addFriend('turtle', SPR.turtle, PAL.turtle, 'ko-friend-turtle');
      addFriendFx('fish', ['ko-fx-wake a', 'ko-fx-wake b', 'ko-fx-push-bubble a']);
      addFriendFx('shrimp', ['ko-fx-bubble a', 'ko-fx-bubble b', 'ko-fx-bubble c', 'ko-fx-light']);
      addFriendFx('crab', ['ko-fx-gem', 'ko-fx-gem-shine a', 'ko-fx-gem-shine b']);
      addFriendFx('jelly', ['ko-fx-spark a', 'ko-fx-spark b', 'ko-fx-spark c']);
      addFriendFx('turtle', ['ko-fx-escort a', 'ko-fx-escort b']);
      overlay.appendChild(friendsBox);
      overlay.appendChild(sceneKrill);
      const sceneEvent = el('div', 'ko-scene-event');
      sceneEvent.dataset.ko = 'scene-event';
      sceneEvent.hidden = true;
      sceneEvent.setAttribute('role', 'img');
      const sceneEventArt = el('span', 'ko-event-art');
      const sceneEventPx = el('i', 'ko-event-px');
      sceneEventArt.appendChild(sceneEventPx);
      sceneEvent.appendChild(sceneEventArt);
      overlay.appendChild(sceneEvent);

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
      const waterDrain = el('div', 'ko-water-drain');
      waterDrain.dataset.ko = 'water-drain';
      waterDrain.setAttribute('aria-hidden', 'true');
      waterDrain.hidden = true;
      overlay.appendChild(waterDrain);
      overlay.appendChild(pills);
      const narr = el('div', 'ko-narr');
      narr.dataset.ko = 'narr';
      narr.setAttribute('aria-live', 'polite');
      narr.hidden = true;
      overlay.appendChild(narr);

      ocean = { sea, bands, dither, world, sky, surface, island, boat, buoy, turtleFloat, layers: oceanLayers, ruins, rockL, rockR, life, lively, details, pills, narr, vig, eyes, rays, snow, bubbles, glow, sonar, waterDrain, friendsBox, friends, friendFx, sceneEvent: { root: sceneEvent, art: sceneEventArt },
        krill: { root: sceneKrill, trail: sceneTrail, bob: sceneBob, sprite: sceneSprite, accBack: sceneAccBack, acc: sceneAcc, mouth: sceneMouth, hit: sceneHit, zzz: sceneZzz, lv: sceneLv, lvText: sceneLvText, lvBar: sceneKpBar, lvFill: sceneKpFill, interest: sceneInterest, speech: sceneSpeech, blubBubbles } };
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
      const streakBox = el('div', 'ko-chipbox ko-streak');
      streakBox.dataset.ko = 'streak-meter';
      streakBox.dataset.streak = '0';
      streakBox.dataset.mult = '1';
      streakBox.appendChild(el('span', 'ko-chip-label', t('streakLabel')));
      const streakVal = el('b', 'ko-streak-value', '×1');
      streakVal.dataset.ko = 'streak-value';
      streakBox.appendChild(streakVal);
      const streakPips = el('span', 'ko-streak-pips');
      streakPips.dataset.ko = 'streak-pips';
      for (let i = 0; i < 6; i += 1) streakPips.appendChild(el('i', 'ko-streak-pip'));
      streakBox.appendChild(streakPips);
      left.appendChild(streakBox);
      const setChip = el('div', 'ko-chipbox ko-set-chip');
      setChip.dataset.ko = 'active-set';
      setChip.hidden = true;
      left.appendChild(setChip);
      const shieldChip = el('div', 'ko-chipbox ko-shield-chip');
      shieldChip.dataset.ko = 'shield';
      shieldChip.hidden = true;
      left.appendChild(shieldChip);
      main.appendChild(left);

      const center = el('div', 'ko-top-center');
      const progress = el('div', 'ko-chipbox ko-progress ko-progress-center', tf('promptOf', { a: '1', b: String(KO.DAY_PROMPTS) }));
      progress.dataset.ko = 'progress';
      center.appendChild(progress);
      main.appendChild(center);

      const right = el('div', 'ko-top-right');
      const purseStack = el('div', 'ko-purse-stack');
      purseStack.dataset.ko = 'purse-stack';
      const purse = el('div', 'ko-chipbox ko-purse');
      purse.dataset.ko = 'purse';
      const gemIcon = el('span', 'ko-gem-icon', '◆');
      gemIcon.setAttribute('aria-hidden', 'true');
      purse.appendChild(gemIcon);
      const purseVal = el('b', 'ko-purse-value', '0');
      purseVal.dataset.ko = 'purse-value';
      purse.appendChild(purseVal);
      purseStack.appendChild(purse);
      const bucks = el('div', 'ko-chipbox ko-bucks');
      bucks.dataset.ko = 'bucks';
      const buckIcon = el('span', 'ko-buck-icon', '✦');
      buckIcon.setAttribute('aria-hidden', 'true');
      bucks.appendChild(buckIcon);
      const bucksVal = el('b', 'ko-bucks-value', '0');
      bucksVal.dataset.ko = 'bucks-value';
      bucks.appendChild(bucksVal);
      purseStack.appendChild(bucks);
      right.appendChild(purseStack);
      const hudBtn = el('button', 'ko-btn ko-hud-toggle', t('hud'));
      hudBtn.type = 'button';
      hudBtn.dataset.ko = 'hud-toggle';
      hudBtn.dataset.shown = 'false';
      hudBtn.setAttribute('aria-pressed', 'false');
      hudBtn.setAttribute('aria-label', t('hudShow'));
      hudBtn.title = t('hudShow');
      right.appendChild(hudBtn);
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
      petRideEl = el('div', 'ko-pet-ride');
      petRideEl.dataset.ko = 'pet-ride';
      petRideEl.hidden = true;
      bar.appendChild(petRideEl);
      const goldenBanner = el('div', 'ko-golden-banner');
      goldenBanner.dataset.ko = 'golden-banner';
      goldenBanner.hidden = true;
      goldenBanner.appendChild(el('b', 'ko-golden-title', t('goldenBanner')));
      goldenBanner.appendChild(el('span', 'ko-golden-note', t('goldenNote')));
      bar.appendChild(goldenBanner);

      topbarRefs = {
        bar, left, score, scoreVal, streak: streakBox, streakVal, streakPips, setChip, shieldChip, progress, right, purseStack, purse, purseVal, bucks, bucksVal,
        hudBtn, sound, quit, levelRow, lv, barTrack, fill, frac, petRide: petRideEl, golden: goldenBanner
      };
      hudBtn.addEventListener('click', () => {
        hudShown = !hudShown;
        writeHudPref(hudShown);
        applyHudVisibility();
      });
      sound.addEventListener('click', () => setDiveSound(!diveSoundOn));
      quit.addEventListener('click', () => dispose());
      return bar;
    }
    function applyHudVisibility() {
      if (!document.body) return;
      document.body.classList.toggle('ko-hud-shown', hudShown);
      const refs = topbarRefs;
      if (refs && refs.hudBtn) {
        const on = hudShown === true;
        refs.hudBtn.dataset.shown = on ? 'true' : 'false';
        refs.hudBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
        const label = on ? t('hudHide') : t('hudShow');
        refs.hudBtn.setAttribute('aria-label', label);
        refs.hudBtn.title = label;
      }
      if (overlay) {
        if (typeof layout === 'function') layout();
        else if (typeof scheduleLayout === 'function') scheduleLayout();
      }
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
      rulerRefs = { ruler, ticks, labels, marker, chip, step: 0, scroll: 0, ppm: 0, labelStep: 0, height: 0, maxScroll: 0, maxD: MAX_DEPTH, worldLen: 0 };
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
      faucetCornerEl = button(t('shopFaucetReady'), 'faucet-ready', 'ko-faucet-corner', () => openFaucetFromDive());
      faucetCornerEl.hidden = true;
      faucetCornerEl.setAttribute('aria-label', t('shopFaucetAria'));
      panel.appendChild(faucetCornerEl);
      drawerEl = el('div', 'ko-drawer');
      drawerEl.dataset.ko = 'drawer';
      drawerEl.hidden = true;
      panel.appendChild(drawerEl);
      toastEl = el('div', 'ko-toast');
      toastEl.dataset.ko = 'toast';
      toastEl.setAttribute('role', 'status');
      panel.appendChild(toastEl);
      achToastEl = el('div', 'ko-ach-toast');
      achToastEl.dataset.ko = 'achievement-toast';
      achToastEl.setAttribute('role', 'status');
      achToastEl.hidden = true;
      panel.appendChild(achToastEl);
      collectionEl = el('div', 'ko-collection');
      collectionEl.dataset.ko = 'collection-page';
      collectionEl.setAttribute('role', 'dialog');
      collectionEl.setAttribute('aria-label', t('collectionTitle'));
      collectionEl.hidden = true;
      panel.appendChild(collectionEl);
      skillsEl = el('div', 'ko-collection ko-skills');
      skillsEl.dataset.ko = 'skills-page';
      skillsEl.setAttribute('role', 'dialog');
      skillsEl.setAttribute('aria-label', t('skillsTitle'));
      skillsEl.hidden = true;
      panel.appendChild(skillsEl);
      codexEl = el('div', 'ko-collection ko-codex');
      codexEl.dataset.ko = 'codex-page';
      codexEl.setAttribute('role', 'dialog');
      codexEl.setAttribute('aria-label', t('codexTitle'));
      codexEl.hidden = true;
      panel.appendChild(codexEl);
      scenesEl = el('div', 'ko-collection ko-scenes');
      scenesEl.dataset.ko = 'scenes-page';
      scenesEl.setAttribute('role', 'dialog');
      scenesEl.setAttribute('aria-label', t('scenesTitle'));
      scenesEl.hidden = true;
      panel.appendChild(scenesEl);
      mascotEl = el('div', 'ko-mascot-dock');
      mascotEl.dataset.ko = 'mascot';
      mascotEl.dataset.set = 'none';
      mascotEl.dataset.aura = KO.DEFAULT_AURA || '#5ad1c8';
      mascotEl.setAttribute('role', 'img');
      const mascotAura = el('div', 'ko-mascot-aura');
      mascotAura.dataset.ko = 'mascot-aura';
      mascotAura.setAttribute('aria-hidden', 'true');
      mascotEl.appendChild(mascotAura);
      const mascotBox = el('div', 'ko-mascot-sprite-box');
      mascotBox.dataset.ko = 'mascot-sprite-box';
      mascotEl.appendChild(mascotBox);
      panel.appendChild(mascotEl);
      overlay.appendChild(panel);
    }

    /* --- audio: dive owns the music bus gain while it is open --------------- */
    function ambienceSource() { return 'krill-dive-sound.mp3'; }
    function deepOceanSource() { return 'deep-ocean.mp3'; }
    function currentKrillionLevel() {
      try {
        const st = statusNow();
        if (st && typeof st.level === 'number') return st.level;
      } catch (_) {}
      return 1;
    }
    function activeAmbienceSource() { return ambienceMode === 'deep' ? deepOceanSource() : ambienceSource(); }
    function activeAmbienceEl() { return ambienceMode === 'deep' ? deepEl : ambienceEl; }
    function ensureDeepOcean() {
      if (deepEl) return deepEl;
      if (typeof root === 'undefined' || typeof root.Audio !== 'function') { deepOceanAvailable = false; return null; }
      try {
        deepEl = new root.Audio(deepOceanSource());
        deepEl.loop = true;
        deepEl.preload = 'auto';
        deepEl.volume = 0;
        if (typeof deepEl.addEventListener === 'function') {
          deepEl.addEventListener('error', () => {
            deepOceanAvailable = false;
            if (ambienceMode === 'deep') fallbackFromDeep();
          });
        }
      } catch (_) { deepEl = null; deepOceanAvailable = false; }
      return deepEl;
    }
    function ensureAmbience() {
      if (ambienceEl) return ambienceEl;
      if (typeof root === 'undefined' || typeof root.Audio !== 'function') { ambienceAvailable = false; return null; }
      try {
        ambienceEl = new root.Audio(ambienceSource());
        ambienceEl.loop = true;
        ambienceEl.preload = 'auto';
        ambienceEl.volume = 0;
        if (typeof ambienceEl.addEventListener === 'function') {
          ambienceEl.addEventListener('error', () => {
            ambienceAvailable = false;
            if (ambienceMode === 'ambience') ambienceToMusic();
          });
        }
      } catch (_) { ambienceEl = null; ambienceAvailable = false; }
      return ambienceEl;
    }
    function setAmbienceExternal(on) {
      ambienceExternal = on === true;
      const a = audio();
      if (a && typeof a.setExternalMusicActive === 'function') {
        try { a.setExternalMusicActive(on === true); } catch (_) {}
      }
    }
    function rampAmbience(to, ms, done) {
      if (ambienceFadeTimer !== null) { clearInterval(ambienceFadeTimer); ambienceFadeTimer = null; }
      if (!ambienceEl) { if (done) done(); return; }
      const target = clamp(Number(to) || 0, 0, 1);
      const from = Number(ambienceEl.volume) || 0;
      if (!(ms > 0) || typeof setInterval !== 'function') {
        try { ambienceEl.volume = target; } catch (_) {}
        if (done) done();
        return;
      }
      const steps = Math.max(1, Math.round(ms / 100));
      let i = 0;
      ambienceFadeTimer = setInterval(() => {
        i += 1;
        const u = Math.min(1, i / steps);
        try { ambienceEl.volume = clamp(from + (target - from) * u, 0, 1); } catch (_) {}
        if (u >= 1) {
          if (ambienceFadeTimer !== null) { clearInterval(ambienceFadeTimer); ambienceFadeTimer = null; }
          if (done) done();
        }
      }, 100);
    }
    function rampDeep(to, ms, done) {
      if (deepFadeTimer !== null) { clearInterval(deepFadeTimer); deepFadeTimer = null; }
      if (!deepEl) { if (done) done(); return; }
      const target = clamp(Number(to) || 0, 0, 1);
      const from = Number(deepEl.volume) || 0;
      if (!(ms > 0) || typeof setInterval !== 'function') {
        try { deepEl.volume = target; } catch (_) {}
        if (done) done();
        return;
      }
      const steps = Math.max(1, Math.round(ms / 100));
      let i = 0;
      deepFadeTimer = setInterval(() => {
        i += 1;
        const u = Math.min(1, i / steps);
        try { deepEl.volume = clamp(from + (target - from) * u, 0, 1); } catch (_) {}
        if (u >= 1) {
          if (deepFadeTimer !== null) { clearInterval(deepFadeTimer); deepFadeTimer = null; }
          if (done) done();
        }
      }, 100);
    }
    /* Level 1 dives play Dani's Deep Ocean loop instead of the old ambience
       alternation.  The soundtrack stays parked exactly like an ambience
       block; if the recording cannot play, the soundtrack comes back so the
       dive is never silent. */
    function fallbackFromDeep() {
      if (ambienceTimer !== null) { clearTimeout(ambienceTimer); ambienceTimer = null; }
      if (ambienceExternalTimer !== null) { clearTimeout(ambienceExternalTimer); ambienceExternalTimer = null; }
      if (deepFadeTimer !== null) { clearInterval(deepFadeTimer); deepFadeTimer = null; }
      ambienceMode = 'music';
      ambienceExternal = false;
      const a = audio();
      if (a) {
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(0, 0); } catch (_) {}
        try { if (typeof a.setExternalMusicActive === 'function') a.setExternalMusicActive(false); } catch (_) {}
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(musicFactor, AMBIENCE_FADE_S); } catch (_) {}
      }
      lastMusicScale = null;
      if (deepEl) { try { deepEl.pause(); deepEl.volume = 0; } catch (_) {} }
      ensureAmbience();
      scheduleAmbience();
    }
    function ambienceToDeep() {
      if (!diveSoundOn) { stopAmbience(); return; }
      const el = ensureDeepOcean();
      if (!el || !deepOceanAvailable) { fallbackFromDeep(); return; }
      ambienceMode = 'deep';
      if (ambienceTimer !== null) { clearTimeout(ambienceTimer); ambienceTimer = null; }
      if (ambienceExternalTimer !== null) { clearTimeout(ambienceExternalTimer); ambienceExternalTimer = null; }
      const a = audio();
      if (a && typeof a.setMusicDepthGain === 'function') {
        try { a.setMusicDepthGain(0, AMBIENCE_FADE_S); } catch (_) {}
      }
      lastMusicScale = 0;
      try { el.volume = 0; } catch (_) {}
      let p = null, threw = false;
      try { p = el.play(); } catch (_) { threw = true; }
      if (threw) { fallbackFromDeep(); return; }
      if (p && typeof p.catch === 'function') {
        p.catch(() => { if (ambienceMode === 'deep') fallbackFromDeep(); });
      }
      rampDeep(AMBIENCE_VOLUME, AMBIENCE_FADE_S * 1000, null);
      ambienceExternalTimer = setTimeout(() => {
        ambienceExternalTimer = null;
        if (ambienceMode === 'deep' && diveSoundOn) setAmbienceExternal(true);
      }, AMBIENCE_FADE_S * 1000);
    }
    function resumeLegacyAfterDeep() {
      if (ambienceTimer !== null) { clearTimeout(ambienceTimer); ambienceTimer = null; }
      if (ambienceExternalTimer !== null) { clearTimeout(ambienceExternalTimer); ambienceExternalTimer = null; }
      ambienceMode = 'music';
      ambienceExternal = false;
      const a = audio();
      if (a) {
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(0, 0); } catch (_) {}
        try { if (typeof a.setExternalMusicActive === 'function') a.setExternalMusicActive(false); } catch (_) {}
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(musicFactor, AMBIENCE_FADE_S); } catch (_) {}
      }
      lastMusicScale = null;
      if (deepEl) {
        rampDeep(0, AMBIENCE_FADE_S * 1000, () => {
          if (ambienceMode !== 'deep' && deepEl) { try { deepEl.pause(); } catch (_) {} }
        });
      }
      ensureAmbience();
      scheduleAmbience();
    }
    function enterDeep() {
      if (!diveSoundOn) return;
      if (ambienceTimer !== null) { clearTimeout(ambienceTimer); ambienceTimer = null; }
      if (ambienceExternalTimer !== null) { clearTimeout(ambienceExternalTimer); ambienceExternalTimer = null; }
      if (ambienceMode === 'ambience' && ambienceEl) {
        rampAmbience(0, AMBIENCE_FADE_S * 1000, () => {
          if (ambienceMode === 'deep' && ambienceEl) { try { ambienceEl.pause(); } catch (_) {} }
        });
      }
      ambienceMode = 'deep';
      ambienceExternal = false;
      ambienceToDeep();
    }
    function syncDeepOcean(level) {
      if (!overlay || !diveSoundOn) return;
      if (level === 1) {
        if (ambienceMode !== 'deep') enterDeep();
      } else if (ambienceMode === 'deep') {
        resumeLegacyAfterDeep();
      }
    }
    function scheduleAmbience() {
      if (ambienceTimer !== null) { clearTimeout(ambienceTimer); ambienceTimer = null; }
      if (!diveSoundOn || ambienceMode === 'off' || ambienceMode === 'deep') return;
      ambienceTimer = setTimeout(() => {
        ambienceTimer = null;
        if (!diveSoundOn || ambienceMode === 'off' || ambienceMode === 'deep') return;
        ambienceBlocks += 1;
        if (ambienceMode === 'ambience') ambienceToMusic();
        else ambienceToAmbience();
        scheduleAmbience();
      }, AMBIENCE_BLOCK_MS);
    }
    function ambienceToMusic() {
      ambienceMode = 'music';
      if (ambienceExternalTimer !== null) { clearTimeout(ambienceExternalTimer); ambienceExternalTimer = null; }
      const a = audio();
      if (a) {
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(0, 0); } catch (_) {}
        try { if (typeof a.setExternalMusicActive === 'function') a.setExternalMusicActive(false); } catch (_) {}
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(musicFactor, AMBIENCE_FADE_S); } catch (_) {}
      }
      lastMusicScale = null;
      ambienceExternal = false;
      rampAmbience(0, AMBIENCE_FADE_S * 1000, () => {
        if (ambienceMode === 'music' && ambienceEl) {
          try { ambienceEl.pause(); } catch (_) {}
        }
      });
      if (deepEl) {
        rampDeep(0, AMBIENCE_FADE_S * 1000, () => {
          if (ambienceMode !== 'deep' && deepEl) { try { deepEl.pause(); } catch (_) {} }
        });
      }
    }
    function ambienceToAmbience() {
      if (deepEl && ambienceMode !== 'deep') {
        rampDeep(0, AMBIENCE_FADE_S * 1000, () => {
          if (ambienceMode !== 'deep' && deepEl) { try { deepEl.pause(); } catch (_) {} }
        });
      }
      const el = ensureAmbience();
      if (!el || !ambienceAvailable) {
        /* Without the loop the soundtrack keeps playing; never fade to silence. */
        ambienceMode = 'music';
        const a = audio();
        if (a && typeof a.setMusicDepthGain === 'function') {
          try { a.setMusicDepthGain(musicFactor, AMBIENCE_FADE_S); } catch (_) {}
        }
        return;
      }
      ambienceMode = 'ambience';
      const a = audio();
      if (a && typeof a.setMusicDepthGain === 'function') {
        try { a.setMusicDepthGain(0, AMBIENCE_FADE_S); } catch (_) {}
      }
      try { el.volume = 0; } catch (_) {}
      try {
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      } catch (_) {}
      rampAmbience(AMBIENCE_VOLUME, AMBIENCE_FADE_S * 1000, null);
      if (ambienceExternalTimer !== null) { clearTimeout(ambienceExternalTimer); ambienceExternalTimer = null; }
      ambienceExternalTimer = setTimeout(() => {
        ambienceExternalTimer = null;
        if (ambienceMode === 'ambience' && diveSoundOn) setAmbienceExternal(true);
      }, AMBIENCE_FADE_S * 1000);
    }
    function stopAmbience() {
      if (ambienceTimer !== null) { clearTimeout(ambienceTimer); ambienceTimer = null; }
      if (ambienceExternalTimer !== null) { clearTimeout(ambienceExternalTimer); ambienceExternalTimer = null; }
      if (ambienceFadeTimer !== null) { clearInterval(ambienceFadeTimer); ambienceFadeTimer = null; }
      if (deepFadeTimer !== null) { clearInterval(deepFadeTimer); deepFadeTimer = null; }
      if (ambienceEl) {
        try { ambienceEl.pause(); ambienceEl.volume = 0; } catch (_) {}
      }
      if (deepEl) {
        try { deepEl.pause(); deepEl.volume = 0; } catch (_) {}
      }
      ambienceMode = 'off';
      setAmbienceExternal(false);
    }
    function startAmbience() {
      stopAmbience();
      if (!diveSoundOn) return;
      if (currentKrillionLevel() === 1) {
        /* Level 1: Deep Ocean replaces the ambience alternation outright. */
        ambienceMode = 'deep';
        ambienceExternal = false;
        ambienceToDeep();
        return;
      }
      /* The player's soundtrack is already playing when the dive opens, so
         the first 15 s block is the soundtrack; the ambience loop alternates
         with it from the first tick.  Creating the element now preloads the
         sound without cutting the track the player is listening to. */
      ambienceMode = 'music';
      ambienceExternal = false;
      ensureAmbience();
      scheduleAmbience();
    }

    /* --- procedural dive audio: small WebAudio cues owned by this overlay -- */
    const DIVE_AUDIO_PITCH_TOP = 220;
    const DIVE_AUDIO_PITCH_DEEP = 82;
    const DIVE_AUDIO_CUTOFF_TOP = 1800;
    const DIVE_AUDIO_CUTOFF_DEEP = 220;
    const diveAudioParams = (ratio) => {
      const r = clamp(Number(ratio) || 0, 0, 1);
      const pitchHz = DIVE_AUDIO_PITCH_TOP * Math.pow(DIVE_AUDIO_PITCH_DEEP / DIVE_AUDIO_PITCH_TOP, r);
      const cutoffHz = DIVE_AUDIO_CUTOFF_TOP * Math.pow(DIVE_AUDIO_CUTOFF_DEEP / DIVE_AUDIO_CUTOFF_TOP, r);
      return { ratio: r, pitchHz: Math.round(pitchHz * 100) / 100, cutoffHz: Math.round(cutoffHz * 100) / 100 };
    };
    function resetDiveAudioStats() {
      diveAudioStats = { created: diveAudioStats.created, splash: 0, answer: 0, descent: 0, pearly: 0, crit: 0, supercrit: 0, oceanic: 0, bubbles: 0, blub: 0, kp: 0, blocked: 0, nodes: 0, quick: 0, combo: 0, milestone: 0, drop: 0, record: 0, jackpot: 0, almost: 0, lastCue: null, lastRatio: 0, lastPitchHz: 0, lastCutoffHz: 0, bedActive: false, bedPitchHz: 0, bedCutoffHz: 0 };
    }
    function diveAudioPermitted() {
      if (!diveSoundOn) return false;
      const s = audioStatus();
      if (!s) return false;
      if (s.muted === true) return false;
      return s.fxEnabled === true;
    }
    function diveAudioReady() {
      const s = audioStatus();
      return !!s && (s.unlocked === true || s.contextState === 'running');
    }
    function userActivationActive() {
      try {
        const ua = root.navigator && root.navigator.userActivation;
        return !!(ua && ua.isActive === true);
      } catch (_) { return false; }
    }
    function ensureDiveAudio() {
      if (diveAudioCtx && diveAudioCtx.state !== 'closed') return diveAudioCtx;
      if (diveAudioFailed) return null;
      try {
        const Ctor = root.AudioContext || root.webkitAudioContext;
        if (typeof Ctor !== 'function') { diveAudioFailed = true; return null; }
        if (diveAudioCtx && diveAudioCtx.state === 'closed') {
          diveAudioCtx = null; diveAudioMaster = null; diveAudioNoise = null; diveAudioBed = null;
        }
        diveAudioCtx = new Ctor();
        diveAudioStats.created += 1;
        if (diveAudioCtx.state === 'suspended' && typeof diveAudioCtx.resume === 'function') {
          const p = diveAudioCtx.resume();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
        return diveAudioCtx;
      } catch (_) {
        diveAudioFailed = true;
        diveAudioCtx = null;
        return null;
      }
    }
    function ensureDiveAudioGraph() {
      const ctx = ensureDiveAudio();
      if (!ctx) return null;
      try {
        if (!diveAudioMaster || diveAudioMaster.context !== ctx) {
          diveAudioMaster = ctx.createGain();
          diveAudioMaster.gain.value = 0.8;
          diveAudioMaster.connect(ctx.destination);
        } else {
          const t = ctx.currentTime;
          diveAudioMaster.gain.cancelScheduledValues(t);
          diveAudioMaster.gain.setTargetAtTime(0.8, t, 0.02);
        }
        return ctx;
      } catch (_) {
        diveAudioFailed = true;
        return null;
      }
    }
    function diveAudioNoiseBuffer(ctx) {
      if (diveAudioNoise && diveAudioNoise.context === ctx) return diveAudioNoise;
      try {
        const len = Math.max(1, Math.floor(ctx.sampleRate * 0.6));
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let seed = 1234567;
        for (let i = 0; i < len; i += 1) {
          seed = (seed * 1103515245 + 12345) & 0x7fffffff;
          data[i] = (seed / 0x7fffffff) * 2 - 1;
        }
        diveAudioNoise = buf;
        return buf;
      } catch (_) { return null; }
    }
    function diveAudioBubbles(ctx, when, count, ratio) {
      if (!diveAudioMaster) return;
      const r = clamp(Number(ratio) || 0, 0, 1);
      const base = ctx.currentTime;
      for (let i = 0; i < count; i += 1) {
        try {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          const t = base + (Number(when) || 0) + i * 0.065;
          const f0 = (520 + i * 110) * (1 - 0.38 * r);
          osc.frequency.setValueAtTime(f0, t);
          osc.frequency.exponentialRampToValueAtTime(f0 * 1.55, t + 0.11);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.11, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
          osc.connect(g); g.connect(diveAudioMaster);
          osc.start(t); osc.stop(t + 0.18);
          diveAudioStats.bubbles += 1;
          diveAudioStats.nodes += 1;
        } catch (_) { diveAudioFailed = true; return; }
      }
    }
    function playDiveBlub(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const base = 210 * (1 - 0.32 * clamp(Number(ratio) || 0, 0, 1));
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.48, t + 0.16);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.connect(g); g.connect(diveAudioMaster);
        osc.start(t); osc.stop(t + 0.23);
        diveAudioStats.nodes += 1;
      } catch (_) { diveAudioFailed = true; return; }
      diveAudioBubbles(ctx, 0.02, 5, ratio);
    }
    function playDiveSplash(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime;
        const dur = 0.55;
        const buf = diveAudioNoiseBuffer(ctx);
        if (buf) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.Q.value = 0.8;
          bp.frequency.setValueAtTime(1500, t);
          bp.frequency.exponentialRampToValueAtTime(320, t + dur);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.34, t + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          src.connect(bp); bp.connect(g); g.connect(diveAudioMaster);
          src.start(t); src.stop(t + dur + 0.05);
          diveAudioStats.nodes += 1;
        }
        diveAudioBubbles(ctx, 0.09, 4, ratio);
      } catch (_) { diveAudioFailed = true; }
    }
    function playDiveDescent(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime;
        const dur = 0.9;
        const r = clamp(Number(ratio) || 0, 0, 1);
        const buf = diveAudioNoiseBuffer(ctx);
        if (buf) {
          const src = ctx.createBufferSource();
          src.buffer = buf;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.Q.value = 0.6;
          const f0 = 1300 - 480 * r;
          const f1 = Math.max(120, 300 - 150 * r);
          lp.frequency.setValueAtTime(f0, t);
          lp.frequency.exponentialRampToValueAtTime(f1, t + dur);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.17, t + 0.06);
          g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          src.connect(lp); lp.connect(g); g.connect(diveAudioMaster);
          src.start(t); src.stop(t + dur + 0.05);
          diveAudioStats.nodes += 1;
        }
        diveAudioBubbles(ctx, 0.12, 3, ratio);
      } catch (_) { diveAudioFailed = true; }
    }
    function playDiveAnswer(ctx, ratio) {
      diveAudioBubbles(ctx, 0, 5, ratio);
    }
    function playDiveAlmost(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime;
        const notes = [392, 329.63];
        for (let i = 0; i < notes.length; i += 1) {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          const at = t + i * 0.09;
          osc.frequency.setValueAtTime(notes[i], at);
          osc.frequency.exponentialRampToValueAtTime(notes[i] * 0.94, at + 0.16);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(0.085, at + 0.018);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
          osc.connect(g); g.connect(diveAudioMaster);
          osc.start(at); osc.stop(at + 0.22);
          diveAudioStats.nodes += 1;
        }
      } catch (_) { diveAudioFailed = true; }
    }
    function playDivePearly(ctx) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime;
        const notes = [880, 1174.66, 1567.98];
        for (let i = 0; i < notes.length; i += 1) {
          const osc = ctx.createOscillator();
          osc.type = 'triangle';
          const at = t + i * 0.075;
          osc.frequency.setValueAtTime(notes[i], at);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at);
          g.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
          osc.connect(g); g.connect(diveAudioMaster);
          osc.start(at); osc.stop(at + 0.35);
          diveAudioStats.nodes += 1;
        }
      } catch (_) { diveAudioFailed = true; }
    }
    function playDiveCrit(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime, notes = [1046.5, 1318.5];
        for (let i = 0; i < notes.length; i += 1) {
          const osc = ctx.createOscillator(); osc.type = 'square';
          const at = t + i * 0.045;
          osc.frequency.setValueAtTime(notes[i], at);
          osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.08, at + 0.1);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.10, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.16);
          osc.connect(g); g.connect(diveAudioMaster); osc.start(at); osc.stop(at + 0.18);
          diveAudioStats.nodes += 1;
        }
      } catch (_) { diveAudioFailed = true; }
    }
    function playDiveSuperCrit(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime, notes = [784, 1046.5, 1318.5, 1568, 2093];
        for (let i = 0; i < notes.length; i += 1) {
          const osc = ctx.createOscillator(); osc.type = 'sawtooth';
          const at = t + i * 0.035;
          osc.frequency.setValueAtTime(notes[i], at);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.09, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.2);
          osc.connect(g); g.connect(diveAudioMaster); osc.start(at); osc.stop(at + 0.22);
          diveAudioStats.nodes += 1;
        }
      } catch (_) { diveAudioFailed = true; }
    }
    function playDiveOceanic(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
        osc.type = 'sine'; osc.frequency.setValueAtTime(196, t); osc.frequency.exponentialRampToValueAtTime(392, t + 0.34);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
        osc.connect(g); g.connect(diveAudioMaster); osc.start(t); osc.stop(t + 0.45);
        diveAudioStats.nodes += 1;
        diveAudioBubbles(ctx, 0.08, 4, ratio);
      } catch (_) { diveAudioFailed = true; }
    }
    function playDiveKp(ctx, ratio) {
      if (!diveAudioMaster) return;
      try {
        const t = ctx.currentTime, notes = [1318.5, 1760];
        for (let i = 0; i < notes.length; i += 1) {
          const osc = ctx.createOscillator(); osc.type = 'triangle';
          const at = t + i * 0.06;
          osc.frequency.setValueAtTime(notes[i], at);
          osc.frequency.exponentialRampToValueAtTime(notes[i] * 1.04, at + 0.08);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(0.085, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, at + 0.18);
          osc.connect(g); g.connect(diveAudioMaster); osc.start(at); osc.stop(at + 0.2);
          diveAudioStats.nodes += 1;
        }
      } catch (_) { diveAudioFailed = true; }
    }
    function startDiveAudioBed(ratio) {
      const p = diveAudioParams(ratio);
      diveAudioStats.lastRatio = p.ratio;
      diveAudioStats.lastPitchHz = p.pitchHz;
      diveAudioStats.lastCutoffHz = p.cutoffHz;
      diveAudioStats.bedPitchHz = p.pitchHz;
      diveAudioStats.bedCutoffHz = p.cutoffHz;
      const ctx = ensureDiveAudioGraph();
      if (!ctx) return;
      if (diveAudioBed) { updateDiveAudioBed(ratio); return; }
      try {
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const osc2 = ctx.createOscillator();
        osc2.type = 'sine';
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 0.7;
        const gain = ctx.createGain();
        osc.frequency.value = p.pitchHz;
        osc2.frequency.value = p.pitchHz * 1.5;
        filter.frequency.value = p.cutoffHz;
        gain.gain.value = 0.0001;
        osc.connect(filter); osc2.connect(filter); filter.connect(gain); gain.connect(diveAudioMaster);
        osc.start(t); osc2.start(t);
        gain.gain.setTargetAtTime(0.032, t, 0.35);
        diveAudioBed = { osc, osc2, filter, gain, pitchHz: p.pitchHz, cutoffHz: p.cutoffHz };
        diveAudioStats.bedActive = true;
        diveAudioStats.nodes += 2;
      } catch (_) { diveAudioFailed = true; }
    }
    function updateDiveAudioBed(ratio) {
      if (!diveAudioPermitted()) {
        if (diveAudioBed) stopDiveAudioBed();
        return;
      }
      const p = diveAudioParams(ratio);
      diveAudioStats.lastRatio = p.ratio;
      diveAudioStats.lastPitchHz = p.pitchHz;
      diveAudioStats.lastCutoffHz = p.cutoffHz;
      if (!diveAudioBed) return;
      const ctx = diveAudioCtx;
      if (!ctx || ctx.state === 'closed') return;
      try {
        const t = ctx.currentTime;
        diveAudioBed.filter.frequency.setTargetAtTime(p.cutoffHz, t, 0.25);
        diveAudioBed.osc.frequency.setTargetAtTime(p.pitchHz, t, 0.25);
        diveAudioBed.osc2.frequency.setTargetAtTime(p.pitchHz * 1.5, t, 0.25);
        diveAudioBed.pitchHz = p.pitchHz;
        diveAudioBed.cutoffHz = p.cutoffHz;
        diveAudioStats.bedPitchHz = p.pitchHz;
        diveAudioStats.bedCutoffHz = p.cutoffHz;
      } catch (_) {}
    }
    function stopDiveAudioBed() {
      const bed = diveAudioBed;
      diveAudioBed = null;
      diveAudioStats.bedActive = false;
      if (bed) {
        try { bed.gain.gain.cancelScheduledValues(diveAudioCtx ? diveAudioCtx.currentTime : 0); } catch (_) {}
        try { bed.gain.gain.value = 0; } catch (_) {}
        try { bed.osc.stop(); } catch (_) {}
        try { bed.osc2.stop(); } catch (_) {}
        try { bed.osc.disconnect(); } catch (_) {}
        try { bed.osc2.disconnect(); } catch (_) {}
        try { bed.filter.disconnect(); } catch (_) {}
        try { bed.gain.disconnect(); } catch (_) {}
      }
      if (diveAudioMaster && diveAudioCtx) {
        try {
          const t = diveAudioCtx.currentTime;
          diveAudioMaster.gain.cancelScheduledValues(t);
          diveAudioMaster.gain.setTargetAtTime(0, t, 0.04);
        } catch (_) {}
      }
    }
    function playDiveCue(kind, opts) {
      const ratio = clamp(Number(opts && opts.ratio) || 0, 0, 1);
      if (!diveAudioPermitted()) { diveAudioStats.blocked += 1; return false; }
      const session = diveAudioSession;
      if (diveAudioReady() || userActivationActive()) ensureDiveAudio();
      const a = audio();
      let p = null;
      try { p = a && typeof a.unlock === 'function' ? a.unlock() : null; } catch (_) { return false; }
      const run = () => {
        if (session !== diveAudioSession) return;
        if (!diveAudioPermitted() || !diveAudioReady()) { diveAudioStats.blocked += 1; return; }
        const ctx = ensureDiveAudioGraph();
        if (!ctx) return;
        if (kind === 'splash') {
          startDiveAudioBed(ratio);
          playDiveSplash(ctx, ratio);
          diveAudioStats.splash += 1;
          diveAudioStats.lastCue = 'splash';
        } else if (kind === 'descent') {
          updateDiveAudioBed(ratio);
          playDiveDescent(ctx, ratio);
          diveAudioStats.descent += 1;
          diveAudioStats.lastCue = 'descent';
        } else if (kind === 'answer') {
          updateDiveAudioBed(ratio);
          playDiveAnswer(ctx, ratio);
          diveAudioStats.answer += 1;
          diveAudioStats.lastCue = 'answer';
        } else if (kind === 'almost') {
          updateDiveAudioBed(ratio);
          playDiveAlmost(ctx, ratio);
          diveAudioStats.almost += 1;
          diveAudioStats.lastCue = 'almost';
        } else if (kind === 'pearly') {
          playDivePearly(ctx);
          diveAudioStats.pearly += 1;
          diveAudioStats.lastCue = 'pearly';
        } else if (kind === 'crit') {
          playDiveCrit(ctx, ratio);
          diveAudioStats.crit += 1;
          diveAudioStats.lastCue = 'crit';
        } else if (kind === 'supercrit') {
          playDiveSuperCrit(ctx, ratio);
          diveAudioStats.supercrit += 1;
          diveAudioStats.lastCue = 'supercrit';
        } else if (kind === 'oceanic') {
          playDiveOceanic(ctx, ratio);
          diveAudioStats.oceanic += 1;
          diveAudioStats.lastCue = 'oceanic';
        } else if (kind === 'kp') {
          playDiveKp(ctx, ratio);
          diveAudioStats.kp += 1;
          diveAudioStats.lastCue = 'kp';
        } else if (kind === 'quick' || kind === 'combo' || kind === 'milestone' || kind === 'drop' || kind === 'record' || kind === 'jackpot') {
          if (kind === 'jackpot') playDiveSuperCrit(ctx, ratio);
          else if (kind === 'milestone' || kind === 'drop' || kind === 'record') playDiveCrit(ctx, ratio);
          else playDiveKp(ctx, ratio);
          diveAudioStats[kind] = (Number(diveAudioStats[kind]) || 0) + 1;
          diveAudioStats.lastCue = kind;
        } else if (kind === 'blub') {
          playDiveBlub(ctx, ratio);
          diveAudioStats.blub += 1;
          diveAudioStats.lastCue = 'blub';
        } else if (kind === 'bed') {
          startDiveAudioBed(ratio);
          diveAudioStats.lastCue = 'bed';
        }
      };
      if (p && typeof p.then === 'function') {
        p.then((ok) => { if (ok === true) run(); }, () => {});
      } else if (p !== false) {
        run();
      }
      return true;
    }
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
      if (diveSoundOn) startAmbience(); else stopAmbience();
      if (!diveSoundOn) stopDiveAudioBed();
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
      if (diveSoundOn) startAmbience(); else stopAmbience();
      if (!diveSoundOn) {
        diveAudioSession += 1;
        stopDiveAudioBed();
      } else if (overlay) {
        playDiveCue('bed', { ratio: depthRatio(currentDepth) });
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
      stopAmbience();
      diveAudioSession += 1;
      stopDiveAudioBed();
      const a = audio();
      if (a) {
        try { if (typeof a.setMusicDepthGain === 'function') a.setMusicDepthGain(1, 0.3); } catch (_) {}
        if (audioChanged && audioBefore && typeof a.configure === 'function') {
          try { a.configure({ sound: audioBefore.sound, music: audioBefore.music }); } catch (_) {}
        }
      }
      audioBefore = null; audioChanged = false; lastMusicScale = null; musicFactor = 1;
      try {
        if (diveAudioCtx && diveAudioCtx.state === 'running' && typeof diveAudioCtx.suspend === 'function') {
          const p = diveAudioCtx.suspend();
          if (p && typeof p.catch === 'function') p.catch(() => {});
        }
      } catch (_) {}
    }
    function applyMusic(depth) {
      const factor = (mode === 'end' || mode === 'entry') ? 1 : clamp(1 - (Number(depth) || 0) / MAX_DEPTH, MUSIC_MIN, 1);
      musicFactor = factor;
      const a = audio();
      if (!a || typeof a.setMusicDepthGain !== 'function') return;
      const target = (ambienceMode === 'deep' && diveSoundOn) ? 0 : factor;
      if (lastMusicScale !== null && Math.abs(lastMusicScale - target) < 0.002) return;
      lastMusicScale = target;
      try { a.setMusicDepthGain(target, 0.5); } catch (_) {}
    }

    /* --- depth visuals ------------------------------------------------------ */
    const seaCache = { depth: null, murk: null, world: null, topVh: null, bands: [], vars: {}, classes: {}, paused: {} };
    const LIVELY_MAX = Math.max(1, Number(KO.MAX_LEVEL) || 20);
    let currentLivelyLevel = 1;
    function livelyFactors(level) {
      const L = clamp(Number(level) || 1, 1, LIVELY_MAX);
      const t = LIVELY_MAX > 1 ? (L - 1) / (LIVELY_MAX - 1) : 0;
      const bubble = 1 + 0.6 * t;
      const snow = 1 + 0.6 * t;
      const glow = 1 + 0.5 * t;
      const ray = 1 + 0.5 * t;
      const speed = 1 - 0.45 * t;
      return { level: L, t: t, bubble: bubble, snow: snow, glow: glow, ray: ray, speed: speed };
    }
    function setSeaVar(name, value) {
      if (seaCache.vars[name] === value) return;
      seaCache.vars[name] = value;
      overlay.style.setProperty(name, value);
    }
    function setPaused(node, key, off) {
      if (!node) return;
      const want = !!off;
      if (seaCache.paused[key] === want) return;
      seaCache.paused[key] = want;
      node.classList.toggle('ko-paused', want);
    }
    function paintSea(depth, st) {
      if (!ocean) return;
      const ratio = depthRatio(depth);
      const d = clamp(Number(depth) || 0, 0, MAX_DEPTH);
      const ice = d >= 1000;
      const iceStrength = ice ? clamp(1 - (d - 1000) / 6000, 0.35, 1) : 0;
      const paleBands = [[198, 234, 248], [184, 224, 242], [170, 214, 236], [156, 204, 230], [142, 194, 224], [128, 184, 218], [114, 174, 212], [100, 164, 206]];
      const bands = seaMix(ratio).map((band, i) => band.map((value, k) => Math.round(value + (paleBands[i][k] - value) * iceStrength)));
      ocean.bands.forEach((band, i) => {
        const col = 'rgb(' + bands[i].join(',') + ')';
        if (seaCache.bands[i] === col) return;
        seaCache.bands[i] = col;
        band.style.backgroundColor = col;
      });
      const worldT = 'translateY(' + (-ratio * CAMERA_VH).toFixed(2) + 'vh)';
      if (seaCache.world !== worldT) { seaCache.world = worldT; ocean.world.style.transform = worldT; }
      /* v19-53: far/mid/near ocean layers scroll at different parallax
         rates inside the world, so the sea visibly passes in layers. */
      setSeaVar('--ko-far-shift', (ratio * 55).toFixed(2) + 'vh');
      setSeaVar('--ko-mid-shift', (ratio * 85).toFixed(2) + 'vh');
      setSeaVar('--ko-near-shift', (ratio * 125).toFixed(2) + 'vh');
      setSeaVar('--ko-layer-far', (0.52 + 0.22 * ratio).toFixed(3));
      setSeaVar('--ko-layer-mid', (0.6 + 0.18 * ratio).toFixed(3));
      setSeaVar('--ko-layer-near', clamp((d - 900) / 900, 0, 1).toFixed(3));
      if (overlay.dataset.oceanLayers !== '3') overlay.dataset.oceanLayers = '3';
      if (ocean && Array.isArray(ocean.ruins)) {
        let ruinVisible = 0;
        for (const rc of ocean.ruins) {
          const rd = Number(rc.dataset.depth) || 0;
          const vis = clamp(1 - Math.abs(clamp(Number(depth) || 0, 0, MAX_DEPTH) - rd) / 520, 0, 1);
          const on = vis > 0.01;
          rc.style.opacity = vis.toFixed(3);
          if (rc.dataset.visible !== (on ? 'true' : 'false')) rc.dataset.visible = on ? 'true' : 'false';
          if (on) ruinVisible += 1;
        }
        if (overlay.dataset.ancientStructures !== String(ruinVisible)) overlay.dataset.ancientStructures = String(ruinVisible);
      }
      const topVh = krillTopVh(depth);
      currentKrillTopVh = topVh;
      if (ocean.krill && ocean.krill.root) {
        const topS = topVh.toFixed(2) + 'vh';
        if (seaCache.topVh !== topS) {
          seaCache.topVh = topS;
          ocean.krill.root.style.top = topS;
          ocean.krill.root.dataset.topVh = topVh.toFixed(2);
        }
        const dr = ratio.toFixed(4);
        if (ocean.krill.root.dataset.depthRatio !== dr) ocean.krill.root.dataset.depthRatio = dr;
      }
      updateDiveAudioBed(ratio);
      const fadeIn = (a, b) => clamp((d - a) / (b - a), 0, 1);
      const fadeOut = (a, b) => 1 - fadeIn(a, b);
      /* Photic 0-200 m: rays and fish. Twilight 200-1000 m: fish thin out
         around 300-400 m. Midnight 1000-4000 m: jellyfish, angler and
         bioluminescence. Abyss 4000-6000 m and hadal 6000-8000 m: black
         water, eyes, glow and sonar. */
      const ray = fadeOut(120, 420), fish = fadeOut(220, 380);
      const jelly = Math.min(fadeIn(450, 1100), fadeOut(3500, 4800));
      const angler = fadeIn(1500, 2800), squid = fadeIn(2800, 4800);
      const sonar = fadeIn(1000, 2200), glow = fadeIn(900, 2000);
      const snowBase = 0.35 + 0.35 * ratio;
      const whale = 0.5 * Math.min(fadeIn(1400, 2400), fadeOut(2800, 4200));
      const bubbleBase = 0.35 + 0.45 * ratio;
      const lively = livelyFactors(st && st.level);
      currentLivelyLevel = lively.level;
      const snow = snowBase * lively.snow;
      const bubble = bubbleBase * lively.bubble;
      const glowL = glow * lively.glow;
      const rayL = ray * lively.ray;
      const depthS = String(Math.round(depth));
      if (overlay.dataset.depth !== depthS) overlay.dataset.depth = depthS;
      overlay.classList.toggle('ko-ice-biome', ice);
      const murkS = ratio.toFixed(3);
      if (overlay.dataset.murk !== murkS) overlay.dataset.murk = murkS;
      if (overlay.dataset.livelyLevel !== String(lively.level)) overlay.dataset.livelyLevel = String(lively.level);
      const lvB = lively.bubble.toFixed(3), lvS = lively.snow.toFixed(3), lvG = lively.glow.toFixed(3), lvR = lively.ray.toFixed(3), lvSp = lively.speed.toFixed(3);
      if (overlay.dataset.livelyBubble !== lvB) overlay.dataset.livelyBubble = lvB;
      if (overlay.dataset.livelySnow !== lvS) overlay.dataset.livelySnow = lvS;
      if (overlay.dataset.livelyGlow !== lvG) overlay.dataset.livelyGlow = lvG;
      if (overlay.dataset.livelySpeed !== lvSp) overlay.dataset.livelySpeed = lvSp;
      setSeaVar('--ko-lively-bubble', lvB);
      setSeaVar('--ko-lively-snow', lvS);
      setSeaVar('--ko-lively-glow', lvG);
      setSeaVar('--ko-lively-ray', lvR);
      setSeaVar('--ko-lively-speed', lvSp);
      setSeaVar('--ko-lively-snow-scale', Math.sqrt(lively.snow).toFixed(4));
      setSeaVar('--ko-lively-bubble-scale', Math.sqrt(lively.bubble).toFixed(4));
      if (ocean && Array.isArray(ocean.lively)) {
        let shown = 0;
        for (let i = 0; i < ocean.lively.length; i += 1) {
          const c = ocean.lively[i];
          const on = lively.level >= Number(c.dataset.level || 99);
          const vis = on ? 'true' : 'false';
          if (c.dataset.visible !== vis) c.dataset.visible = vis;
          c.style.opacity = on ? '1' : '0';
          if (on) shown += 1;
        }
        if (overlay.dataset.livelyCritters !== String(shown)) overlay.dataset.livelyCritters = String(shown);
      }
      setSeaVar('--ko-ray', rayL.toFixed(3));
      setSeaVar('--ko-snow', snow.toFixed(3));
      setSeaVar('--ko-fish', fish.toFixed(3));
      setSeaVar('--ko-jelly', jelly.toFixed(3));
      setSeaVar('--ko-angler', angler.toFixed(3));
      setSeaVar('--ko-squid', squid.toFixed(3));
      setSeaVar('--ko-whale', whale.toFixed(3));
      setSeaVar('--ko-bubble', bubble.toFixed(3));
      setSeaVar('--ko-glow', glowL.toFixed(3));
      setSeaVar('--ko-sonar', sonar.toFixed(3));
      setSeaVar('--ko-vig', clamp((ratio - 0.25) * 1.1, 0, 0.86).toFixed(3));
      const eyeS = clamp((ratio - 0.6) * 2.05, 0, 0.82).toFixed(3);
      setSeaVar('--ko-eye', eyeS);
      if (ocean.waterDrain) {
        const lavaOn = !!(st && st.activeSet === 'lava-lamp');
        const sinks = Math.max(0, Number(st && st.lavaSinks) || 0);
        const waterPct = lavaOn ? Math.max(0, 100 - sinks * 0.1) : 100;
        ocean.waterDrain.hidden = !lavaOn;
        ocean.waterDrain.style.height = waterPct.toFixed(1) + '%';
        ocean.waterDrain.dataset.water = waterPct.toFixed(1);
        ocean.waterDrain.dataset.sinks = String(sinks);
        if (lavaOn) ocean.waterDrain.setAttribute('aria-label', tf('waterLevel', { p: num(Math.round(waterPct * 10) / 10) }));
      }
      /* Pause animations of layers whose opacity is zero: invisible critters,
         eyes, glow and sonar should not burn compositor frames in the
         shallows or the abyss.  animation-name stays intact for the motion
         contract; only play-state rests. */
      const crit = [
        ['fish', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-fish') : null, fish],
        ['fish2', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-fish2') : null, fish],
        ['jelly', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-jelly') : null, jelly],
        ['jelly2', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-jelly2') : null, jelly],
        ['jelly3', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-jelly3') : null, jelly],
        ['angler', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-angler') : null, angler],
        ['squid', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-squid') : null, squid],
        ['whale', ocean.life && ocean.life.querySelector ? ocean.life.querySelector('.ko-whale') : null, whale]
      ];
      for (const [key, node, op] of crit) setPaused(node, key, op <= 0.001);
      setPaused(ocean.eyes, 'eyes', Number(eyeS) <= 0.001);
      setPaused(ocean.glow, 'glow', glowL <= 0.001);
      setPaused(ocean.sonar, 'sonar', sonar <= 0.001);
      const detailedOcean = !!(st && Array.isArray(st.jokers) && st.jokers.includes('detailed-ocean'));
      const linearRatio = clamp(d / MAX_DEPTH, 0, 1);
      const detailCount = detailedOcean ? Math.min(5, Math.max(0, Math.floor(linearRatio * 5) + (linearRatio > 0 ? 1 : 0))) : 0;
      overlay.dataset.detailedOcean = detailedOcean ? 'true' : 'false';
      overlay.dataset.detailCritters = String(detailCount);
      if (ocean && Array.isArray(ocean.details)) {
        for (let i = 0; i < ocean.details.length; i += 1) {
          const c = ocean.details[i];
          const on = i < detailCount;
          c.style.opacity = on ? '1' : '0';
          c.dataset.visible = on ? 'true' : 'false';
        }
      }
      overlay.classList.toggle('ko-deep', ratio >= 0.45);
      overlay.classList.toggle('ko-abyss', ratio >= 0.9);
    }

    function rulerLabel(metres) {
      const m = Math.max(0, Math.round(Number(metres) || 0));
      if (m < 1000) return m + 'm';
      const km = m / 1000;
      const text = Number.isInteger(km) ? String(km) : String(km).replace(/0+$/, '').replace(/\.$/, '');
      return text + 'km';
    }
    function rulerGeometry(H, maxD) {
      const h = Math.max(1, Number(H) || 1);
      const maxDepth = Math.max(1, Number(maxD) || MAX_DEPTH);
      /* Log ladder: 50, 100, 200, 300, 500, 750, 1km … 7km (and beyond for
         Balatro / Endless dives).  The world is 4 windows long, so the whole
         dive is reachable with the marker while the near labels stay apart. */
      const worldLen = Math.max(480, h * 4);
      const step = clamp(h / 5.5, 22, 240);
      const ppm = worldLen / maxDepth;
      const pad = RULER_PAD;
      const maxScroll = Math.max(0, pad + worldLen - (h - pad));
      return { h, labelStep: 0, step, ppm, pad, worldLen, maxD: maxDepth, maxScroll };
    }

    function paintRuler(depth) {
      if (!rulerEl || !rulerRefs) return;
      const refs = rulerRefs;
      const d = Math.max(0, Number(depth) || 0);
      const maxD = rulerMaxFor(d);
      const dClamped = clamp(d, 0, maxD);
      const H = rulerEl.clientHeight || refs.height || 200;
      const g = rulerGeometry(H, maxD);
      refs.height = H;
      refs.step = g.step;
      refs.ppm = g.ppm;
      refs.labelStep = g.labelStep;
      refs.maxScroll = g.maxScroll;
      refs.maxD = maxD;
      refs.worldLen = g.worldLen;
      const worldY = g.pad + rulerU(dClamped, maxD) * g.worldLen;
      const scroll = clamp(worldY - RULER_SCROLL_AT * H, 0, g.maxScroll);
      const markerY = clamp(worldY - scroll, g.pad, Math.max(g.pad, H - g.pad));
      refs.scroll = scroll;
      refs.markerY = markerY;
      /* A depth jump (opening a saved shop at 8000 m, a krillion answer)
         must not leave the pill sliding through the labels for half a second:
         snap the marker to the new depth so score, labels, chip and marker
         always describe the same metre reading. */
      const prevDepth = rulerLastDepth;
      const snap = (prevDepth === null && dClamped > 0) || (prevDepth !== null && Math.abs(dClamped - prevDepth) > Math.max(500, maxD * 0.15));
      rulerLastDepth = dClamped;
      if (snap) {
        refs.marker.classList.add('ko-ruler-snap');
        if (rulerSnapRaf !== null && root.cancelAnimationFrame) root.cancelAnimationFrame(rulerSnapRaf);
        const raf = root.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
        rulerSnapRaf = raf(() => { rulerSnapRaf = null; try { refs.marker.classList.remove('ko-ruler-snap'); } catch (_) {} });
      }
      refs.marker.style.transform = 'translateY(' + markerY.toFixed(2) + 'px) translateY(-50%)';
      refs.chip.textContent = num(Math.round(dClamped)) + 'm';
      rulerEl.setAttribute('aria-label', t('ruler') + ' · ' + Math.round(dClamped) + 'm');
      rulerEl.dataset.depth = String(Math.round(dClamped));
      rulerEl.dataset.step = g.step.toFixed(2);
      rulerEl.dataset.ppm = g.ppm.toFixed(4);
      rulerEl.dataset.labelStep = String(g.labelStep);
      rulerEl.dataset.scale = 'log';
      rulerEl.dataset.maxDepth = String(maxD);
      rulerEl.dataset.worldLen = g.worldLen.toFixed(2);
      rulerEl.dataset.scroll = scroll.toFixed(2);
      rulerEl.dataset.scrollMax = g.maxScroll.toFixed(2);
      rulerEl.dataset.marker = markerY.toFixed(2);

      /* label chips: log ladder, a small pool, only those inside the window */
      const labelList = rulerLabelList(maxD);
      const visible = [];
      for (const ld of labelList) {
        const y = g.pad + rulerU(ld, maxD) * g.worldLen - scroll;
        if (y >= -30 && y <= H + 30) visible.push({ d: ld, y: y });
      }
      for (let i = 0; i < refs.labels.length; i += 1) {
        const node = refs.labels[i];
        const item = visible[i];
        if (item) {
          let y = item.y;
          if (Math.abs(y - markerY) < 14) y = markerY + (markerY < H / 2 ? 18 : -18);
          node.textContent = rulerLabel(item.d);
          node.dataset.depth = String(item.d);
          node.style.transform = 'translateY(' + y.toFixed(2) + 'px) translateY(-50%)';
          node.style.visibility = 'visible';
        } else {
          node.textContent = '';
          node.dataset.depth = '';
          node.style.transform = 'translateY(-999px) translateY(-50%)';
          node.style.visibility = 'hidden';
        }
      }

      /* ticks on the same ladder, pooled too */
      const labelSet = new Set(labelList);
      const tickList = rulerTickList(maxD);
      const tickVis = [];
      for (const td of tickList) {
        const y = g.pad + rulerU(td, maxD) * g.worldLen - scroll;
        if (y >= -20 && y <= H + 20) tickVis.push({ d: td, y: y });
      }
      for (let i = 0; i < refs.ticks.length; i += 1) {
        const node = refs.ticks[i];
        const item = tickVis[i];
        if (item) {
          node.className = 'ko-ruler-tick' + (labelSet.has(item.d) ? ' ko-major' : '');
          node.dataset.depth = String(item.d);
          node.style.transform = 'translateY(' + item.y.toFixed(2) + 'px) translateY(-50%)';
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
      const maxD = (rulerRefs && rulerRefs.maxD) || rulerMaxFor(currentDepth);
      const worldLen = (rulerRefs && rulerRefs.worldLen) || Math.max(480, rulerH * 4);
      const cur = rulerU(currentDepth, maxD);
      const markerPx = (rulerRefs && Number.isFinite(rulerRefs.markerY)) ? rulerRefs.markerY : RULER_SCROLL_AT * rulerH;
      const nodes = Array.prototype.slice.call(ocean.pills.querySelectorAll('[data-ko="pill"],[data-ko="prev-label"]'));
      /* Work in top-edge coordinates. Pills are translateY(-50%) and 16px
         tall; the prev label is 14px tall with no translate. */
      const items = nodes.map((node) => {
        const d = Number(node.dataset.depth || 0);
        const isPrev = node.dataset.ko === 'prev-label';
        const base = rulerTop + markerPx + (rulerU(d, maxD) - cur) * worldLen;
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
      /* During a sink the latest answer pill sticks to the krill as it goes
         down; the other pills stay on the depth scale on the left. */
      if (mode === 'sink' && latest && ocean && ocean.krill && ocean.krill.root) {
        const kr = ocean.krill.root.getBoundingClientRect();
        if (kr.width > 0) {
          latest.node.classList.add('ko-pill-on-krill');
          latest.node.style.left = Math.max(8, Math.round(kr.left - 30)) + 'px';
          latest.node.style.top = Math.round(kr.top + kr.height * 0.58) + 'px';
        }
      } else {
        for (const it of items) {
          if (!it.latest) continue;
          it.node.classList.remove('ko-pill-on-krill');
          it.node.style.left = '';
        }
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
      if (document.body) document.body.classList.remove('ko-card-boost');
      let hudBottomRaw = 0;
      if (hudShown) {
        for (const sel of ['#level-hud', '.topbar', '#rank-hud']) {
          const node = document.querySelector(sel);
          if (!node) continue;
          if (node.hidden) continue;
          let cs = null;
          try { cs = window.getComputedStyle(node); } catch (_) {}
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) continue;
          const r = node.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) hudBottomRaw = Math.max(hudBottomRaw, r.bottom);
        }
      }
      const vh = (window && window.innerHeight) || 800;
      const bar = topbarRefs && topbarRefs.bar;
      const cardOpen = mode !== 'sink';
      const boost = cardOpen && hudShown && vh <= 760;
      if (document.body) document.body.classList.toggle('ko-card-boost', boost);
      hudBottomPx = Math.max(0, Math.round(boost ? 0 : hudBottomRaw));
      overlay.style.setProperty('--ko-hud-bottom', hudBottomPx + 'px');
      const br = bar ? bar.getBoundingClientRect() : null;
      topbarBottomPx = br ? Math.max(hudBottomPx, Math.round(br.bottom)) : hudBottomPx;
      const rulerTop = topbarBottomPx + 6;
      overlay.style.setProperty('--ko-ruler-top', rulerTop + 'px');
      overlay.classList.toggle('ko-tight', (vh - topbarBottomPx) <= 430);
      paintRuler(currentDepth);
      positionPills();
      positionSceneForPrompt();
      syncKrillionVisibility();
    }
    function positionSceneForPrompt() {
      const kr = ocean && ocean.krill && ocean.krill.root;
      if (!overlay || !kr) return;
      kr.hidden = false;
      const baseTop = currentKrillTopVh + 'vh';
      if (mode !== 'ask') {
        kr.style.top = baseTop;
        return;
      }
      const card = centerEl && centerEl.querySelector('.ko-prompt-card');
      if (!card) {
        kr.style.top = baseTop;
        return;
      }
      const overlayRect = overlay.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const sceneRect = kr.getBoundingClientRect();
      const sceneHeight = sceneRect.height;
      if (sceneHeight <= 1) {
        kr.style.top = baseTop;
        return;
      }
      const viewportHeight = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
      const bar = centerEl.querySelector('.ko-dive-bar');
      const barRect = bar && bar.getBoundingClientRect();
      const pack = centerEl.querySelector('.ko-dive-pack');
      const packSummary = centerEl.querySelector('.ko-dive-pack-summary');
      const packRect = pack && pack.getBoundingClientRect();
      const packSummaryRect = packSummary && packSummary.getBoundingClientRect();
      const bottomLimit = Math.min(
        viewportHeight - overlayRect.top - 8,
        barRect ? barRect.top - overlayRect.top - 8 : viewportHeight - overlayRect.top - 8
      );
      const basePx = currentKrillTopVh / 100 * viewportHeight - overlayRect.top;
      const candidates = [
        cardRect.bottom - overlayRect.top + 12,
        ...(packRect ? [packRect.bottom - overlayRect.top + 12] : []),
        basePx,
        cardRect.top - overlayRect.top - 12 - sceneHeight
      ];
      const obstacles = [card, pack, packSummary].filter((node) => !!node).map((node) => node.getBoundingClientRect()).filter((rect) => rect.width > 0 && rect.height > 0);
      const overlapsObstacle = (top, rect) => {
        const sceneTop = overlayRect.top + top;
        return sceneRect.left < rect.right && sceneRect.right > rect.left &&
          sceneTop < rect.bottom && sceneTop + sceneHeight > rect.top;
      };
      const fits = (top) => top >= 0 && top + sceneHeight <= bottomLimit && !obstacles.some((rect) => overlapsObstacle(top, rect));
      const top = candidates.find(fits);
      if (top === undefined) {
        /* A very tall card can leave no safe column.  Show the single dock
           mascot instead of allowing either Krillion to cover the prompt. */
        kr.hidden = true;
        return;
      }
      kr.style.top = top + 'px';
    }
    function sceneKrillOnScreen() {
      const kr = ocean && ocean.krill && ocean.krill.root;
      if (!overlay || !kr || kr.hidden) return false;
      try {
        const cs = window.getComputedStyle(kr);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse') return false;
        if (typeof kr.checkVisibility === 'function' && !kr.checkVisibility({ checkVisibilityCSS: true })) return false;
      } catch (_) {}
      const r = kr.getBoundingClientRect();
      const vw = window.innerWidth || (document.documentElement && document.documentElement.clientWidth) || 0;
      const vh = window.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
      return r.width > 1 && r.height > 1 && r.right > 0 && r.bottom > 0 && r.left < vw && r.top < vh;
    }
    function syncKrillionVisibility() {
      if (!mascotEl) return;
      const sceneVisible = sceneKrillOnScreen();
      mascotEl.hidden = sceneVisible;
      if (overlay) overlay.dataset.sceneKrillOnScreen = sceneVisible ? 'true' : 'false';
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
    function todayFindCounts() {
      const counts = {};
      for (const type of (KO.DEEP_EVENT_TYPES || [])) counts[type] = 0;
      const led = ledger();
      for (const key of Object.keys(led || {})) {
        const ev = led[key] && led[key].event;
        if (ev && ev.type && counts[ev.type] !== undefined) counts[ev.type] += 1;
      }
      return counts;
    }
    function todayFindsEl() {
      if (!KO.DEEP_EVENT_TYPES || !KO.DEEP_EVENTS) return null;
      const counts = todayFindCounts();
      const total = KO.DEEP_EVENT_TYPES.reduce((a, type) => a + (counts[type] || 0), 0);
      if (!total) return null;
      const box = el('div', 'ko-event-tally');
      box.dataset.ko = 'event-tally';
      box.dataset.total = String(total);
      box.appendChild(el('b', 'ko-event-tally-title', t('todayFinds')));
      for (const type of KO.DEEP_EVENT_TYPES) {
        const n = counts[type] || 0;
        if (!n) continue;
        const info = KO.DEEP_EVENTS[type];
        const name = locName(info) || type;
        const chip = el('span', 'ko-event-chip');
        chip.dataset.ko = 'event-tally-item';
        chip.dataset.event = type;
        chip.dataset.count = String(n);
        const art = el('span', 'ko-event-art ko-event-art-' + type);
        art.appendChild(el('i', 'ko-event-px'));
        chip.appendChild(art);
        chip.appendChild(el('span', 'ko-event-chip-name', name));
        chip.appendChild(el('b', 'ko-event-chip-count', '×' + num(n)));
        chip.setAttribute('aria-label', name + ' ×' + num(n));
        box.appendChild(chip);
      }
      return box;
    }
    function missionBox(st) {
      const missions = Array.isArray(st && st.missions) ? st.missions : [];
      if (!missions.length) return null;
      const box = el('div', 'ko-missions');
      box.dataset.ko = 'missions';
      box.appendChild(el('b', 'ko-missions-title', t('missionsTitle')));
      for (const m of missions) {
        const row = el('div', 'ko-mission-row');
        row.dataset.ko = 'mission-row';
        row.dataset.id = String(m.id || '');
        row.dataset.done = m.done ? 'true' : 'false';
        row.dataset.claimed = m.claimed ? 'true' : 'false';
        const head = el('div', 'ko-mission-head');
        head.appendChild(el('span', 'ko-mission-name', locPack(m.name) || String(m.id || '')));
        head.appendChild(el('span', 'ko-mission-progress', tf('missionProgress', { a: num(Number(m.progress) || 0), b: num(Number(m.goal) || 1) })));
        row.appendChild(head);
        row.appendChild(el('span', 'ko-mission-desc', locPack(m.desc)));
        const bar = el('div', 'ko-mission-bar');
        const fill = el('i', 'ko-mission-fill');
        const pct = Math.max(0, Math.min(100, Math.round(((Number(m.progress) || 0) / Math.max(1, Number(m.goal) || 1)) * 100)));
        fill.style.width = pct + '%';
        bar.appendChild(fill);
        row.appendChild(bar);
        if (m.done && !m.claimed) {
          const btn = button(tf('missionClaimBtn', { kp: num((m.reward && m.reward.kp) || 0), bucks: num((m.reward && m.reward.bucks) || 0) }), 'mission-claim', 'ko-btn ko-mission-claim', () => {
            const h = host();
            if (!h || typeof h.claimMission !== 'function') { missionMsg = t('missionClaimErr'); paint(); return; }
            let r = null;
            try { r = h.claimMission(m.id); } catch (_) { r = null; }
            if (r && r.ok === true && r.reward) missionMsg = tf('missionClaimOk', { kp: num(r.reward.kp || 0), bucks: num(r.reward.bucks || 0) });
            else missionMsg = (r && r.reason === 'already claimed') ? t('missionClaimed') : t('missionClaimErr');
            paint();
          });
          btn.dataset.mission = String(m.id || '');
          row.appendChild(btn);
        } else {
          row.appendChild(el('span', 'ko-mission-state', m.claimed ? t('missionClaimed') : (m.done ? t('missionDone') : '')));
        }
        box.appendChild(row);
      }
      if (missionMsg) {
        const msg = el('p', 'ko-soft ko-mission-msg', missionMsg);
        msg.dataset.ko = 'mission-msg';
        box.appendChild(msg);
      }
      return box;
    }
    function comebackInfo(st) {
      const cb = (st && st.comeback) || {};
      const pct = Math.round((Number(cb.pct) || 0) * 100);
      const mins = Math.max(1, Math.ceil((Number(cb.remainingMs) || 0) / 60000));
      if (cb.active && pct > 0) return { active: true, text: tf('comebackNow', { pct: num(pct), mins: num(mins) }) };
      const gap = Number(st && st.record && st.record.gap) || 0;
      if (gap > 0 && Number(st && st.record && st.record.today) > 0) return { active: false, text: tf('recordGap', { n: num(gap) }) };
      return null;
    }
    function powerupLabel(id) {
      const key = id === 'freeze' ? 'powerupFreeze' : id === 'skip' ? 'powerupSkip' : id === 'double' ? 'powerupDouble' : id === 'second-chance' ? 'powerupSecondChance' : '';
      return key ? t(key) : String(id || '');
    }
    function capsuleItemName(item) {
      if (!item) return '';
      const list = typeof KO.capsuleItems === 'function' ? KO.capsuleItems() : [];
      const found = list.find((x) => x && x.kind === item.kind && x.id === item.id);
      return found ? (locName(found) || found.id) : String(item.id || item.kind || '');
    }
    function packFailure(r) {
      const reason = r && r.reason;
      packMsg = reason === 'not enough Krilli Bucks' ? t('packNotEnough') : reason === 'choose a whole-cent wager' ? t('wagerWholeCent') : t('packActionFailed');
      paint();
    }
    function divePackAction(name, args, message) {
      const h = host();
      if (!h || typeof h[name] !== 'function') { packMsg = t('noHost'); paint(); return null; }
      let r = null;
      try { r = h[name].apply(h, args || []); } catch (_) { r = null; }
      if (!r || r.ok !== true) { packFailure(r); return r; }
      packMsg = typeof message === 'function' ? message(r) : (message || '');
      paint();
      return r;
    }
    function packPromptId(st, promptId) {
      if (promptId) return promptId;
      const list = st && Array.isArray(st.prompts) ? st.prompts : [];
      const led = ledger();
      const next = list.find((p) => p && !led[p.id]);
      return next ? next.id : (list[0] && list[0].id) || '';
    }
    /* The pack is deliberately a collapsible card: the original dive remains
       compact on small phones, while every new control has a stable data-ko
       hook for keyboard, touch and browser regression tests. */
    function divePackPanel(st, promptId, interactive) {
      const details = el('details', 'ko-dive-pack');
      details.dataset.ko = 'dive-pack';
      details.dataset.interactive = interactive ? 'true' : 'false';
      details.appendChild(el('summary', 'ko-dive-pack-summary', t('packTitle')));
      const body = el('div', 'ko-dive-pack-body');
      body.appendChild(el('p', 'ko-soft ko-pack-hint', t('packHint')));
      if (packMsg) {
        const msg = el('p', 'ko-pack-message', packMsg);
        msg.dataset.ko = 'pack-message';
        msg.setAttribute('role', 'status');
        body.appendChild(msg);
      }
      const pack = (st && st.divePack) || {};
      const wager = pack.wager || {};
      const bag = pack.powerups || {};
      const capsules = pack.capsules || {};
      const golden = pack.golden || {};
      const answered = Number(st && st.answered) || 0;
      const canWager = interactive && !free && answered === 0 && Number(st && st.remaining) > 0;
      const targetPrompt = packPromptId(st, promptId);

      const wagerBox = el('div', 'ko-pack-box ko-wager-box');
      wagerBox.dataset.ko = 'wager-panel';
      wagerBox.appendChild(el('b', 'ko-pack-title', t('wagerTitle')));
      if (wager.active) {
        const amount = Number(wager.amount) || 0;
        const potential = Number(wager.potential) || amount * 2;
        const line = el('p', 'ko-pack-line', tf('wagerActive', { n: fmtBucks(amount), p: fmtBucks(potential) }));
        line.dataset.ko = 'wager-active';
        line.dataset.stake = String(amount);
        line.dataset.potential = String(potential);
        wagerBox.appendChild(line);
        if (canWager) wagerBox.appendChild(button(t('wagerCancel'), 'wager-cancel', 'ko-btn ko-pack-button', () => { divePackAction('chooseWager', [0], ''); }));
      } else if (wager.settled && Number(wager.amount) > 0) {
        const line = el('p', 'ko-pack-line', tf('wagerSettled', { n: fmtBucks(Number(wager.amount) || 0) }));
        line.dataset.ko = 'wager-settled';
        wagerBox.appendChild(line);
      } else if (canWager) {
        const row = el('div', 'ko-pack-row');
        const input = el('input', 'ko-pack-input');
        input.type = 'number';
        input.min = '0';
        input.step = '0.01';
        input.inputMode = 'decimal';
        input.placeholder = t('wagerLabel');
        input.setAttribute('aria-label', t('wagerLabel'));
        input.dataset.ko = 'wager-input';
        const potential = el('p', 'ko-soft');
        potential.dataset.ko = 'wager-potential';
        const updatePotential = () => {
          const value = Number(input.value);
          potential.textContent = tf('wagerPotential', { n: value > 0 ? fmtBucks(value * 2) : '—' });
        };
        input.addEventListener('input', () => { packMsg = ''; updatePotential(); });
        row.appendChild(input);
        const place = button(t('wagerPlace'), 'wager-place', 'ko-btn ko-pack-button ko-primary', () => {
          const value = Number(input.value);
          if (!Number.isFinite(value) || value <= 0 || Math.abs(value * 100 - Math.round(value * 100)) > 1e-7) {
            packMsg = t('wagerWholeCent'); paint(); return;
          }
          divePackAction('chooseWager', [value], (r) => tf('wagerActive', { n: fmtBucks(r.stake || value), p: fmtBucks(r.potential || value * 2) }));
        });
        row.appendChild(place);
        wagerBox.appendChild(row);
        wagerBox.appendChild(potential);
        updatePotential();
      } else if (interactive) {
        wagerBox.appendChild(el('p', 'ko-soft', t('wagerUnavailable')));
      }
      body.appendChild(wagerBox);

      const bagBox = el('div', 'ko-pack-box ko-bag-box');
      bagBox.dataset.ko = 'powerup-bag';
      bagBox.dataset.open = bag.bagOpen ? 'true' : 'false';
      bagBox.appendChild(el('b', 'ko-pack-title', t('bagTitle')));
      if (!bag.bagOpen) {
        bagBox.appendChild(el('p', 'ko-soft', t('bagClosed')));
        if (interactive) {
          const cost = Number(bag.bagCost) || 5;
          const open = button(tf('bagOpen', { n: fmtBucks(cost) }), 'powerup-open', 'ko-btn ko-pack-button', () => {
            divePackAction('openPowerupBag', [], (r) => tf('bagReady'));
          });
          open.disabled = Number(st && st.bucks) < cost || Number(st && st.remaining) <= 0;
          bagBox.appendChild(open);
        }
      } else {
        bagBox.appendChild(el('p', 'ko-pack-line', t('bagReady')));
        const row = el('div', 'ko-powerup-row');
        const owned = Array.isArray(bag.owned) ? bag.owned : [];
        const used = Array.isArray(bag.used) ? bag.used : [];
        const active = bag.active || {};
        for (const id of owned) {
          const isUsed = used.indexOf(id) >= 0;
          const isActive = active.id === id;
          const b = button(powerupLabel(id) + (isActive ? ' ✓' : ''), 'powerup-' + id, 'ko-btn ko-powerup' + (isActive ? ' ko-powerup-active' : ''), () => {
            const h = host();
            if (!h || typeof h.usePowerup !== 'function') { packMsg = t('noHost'); paint(); return; }
            let r = null;
            try { r = h.usePowerup(id, targetPrompt); } catch (_) { r = null; }
            if (!r || r.ok !== true) { packFailure(r); return; }
            packMsg = tf('powerupArmed', { name: powerupLabel(id) });
            if (id === 'skip' && mode === 'ask' && current && current.id === targetPrompt) {
              if (!clockStarted) startClock();
              passNow();
            } else paint();
          });
          b.dataset.powerup = id;
          b.dataset.used = isUsed ? 'true' : 'false';
          b.dataset.active = isActive ? 'true' : 'false';
          b.disabled = !interactive || !targetPrompt || isUsed || (!!active.id && !isActive);
          row.appendChild(b);
        }
        bagBox.appendChild(row);
        if (active.id) bagBox.appendChild(el('p', 'ko-pack-line', tf('powerupArmed', { name: powerupLabel(active.id) })));
        else bagBox.appendChild(el('p', 'ko-soft', t('powerupOne')));
      }
      body.appendChild(bagBox);

      const capsuleBox = el('div', 'ko-pack-box ko-capsule-box');
      capsuleBox.dataset.ko = 'capsule-panel';
      capsuleBox.appendChild(el('b', 'ko-pack-title', t('capsuleTitle')));
      const fragmentLine = el('p', 'ko-pack-line', tf('capsuleFragments', { n: num(Number(capsules.fragments) || 0) }));
      fragmentLine.dataset.ko = 'capsule-fragments';
      fragmentLine.dataset.fragments = String(Number(capsules.fragments) || 0);
      capsuleBox.appendChild(fragmentLine);
      if (Number(capsules.ready) > 0) {
        const ready = el('p', 'ko-pack-line', t('capsuleReady'));
        ready.dataset.ko = 'capsule-ready';
        capsuleBox.appendChild(ready);
      }
      if (capsules.next) capsuleBox.appendChild(el('p', 'ko-soft', tf('capsuleNext', { name: capsuleItemName(capsules.next) })));
      if (interactive) {
        const row = el('div', 'ko-pack-row');
        if (Number(capsules.ready) > 0) {
          row.appendChild(button(t('capsuleOpen'), 'capsule-open', 'ko-btn ko-pack-button', () => {
            divePackAction('openCapsule', [], (r) => r.capsule && r.capsule.duplicate ? t('capsuleDuplicate') : tf('capsuleGot', { name: capsuleItemName(r.capsule) }));
          }));
        }
        const craftCost = Number(capsules.craftCost) || 3;
        if (Number(capsules.fragments) >= craftCost) {
          row.appendChild(button(tf('capsuleCraft', { n: num(craftCost) }), 'capsule-craft', 'ko-btn ko-pack-button', () => {
            divePackAction('craftCapsule', [], (r) => tf('capsuleGot', { name: capsuleItemName(r.capsule) }));
          }));
        }
        if (row.childNodes.length) capsuleBox.appendChild(row);
      } else if (Number(capsules.ready) <= 0) capsuleBox.appendChild(el('p', 'ko-soft', t('capsuleEmpty')));
      body.appendChild(capsuleBox);

      const ghost = (st && st.ghost) || {};
      const ghostBox = el('div', 'ko-pack-box ko-ghost-box');
      ghostBox.dataset.ko = 'ghost-race';
      ghostBox.dataset.record = String(Number(ghost.record) || 0);
      ghostBox.dataset.depth = String(Number(ghost.depth) || 0);
      ghostBox.dataset.gap = String(Number(ghost.gap) || 0);
      ghostBox.dataset.ahead = ghost.ahead ? 'true' : 'false';
      ghostBox.appendChild(el('b', 'ko-pack-title', t('ghostTitle')));
      ghostBox.appendChild(el('p', 'ko-pack-line', tf('ghostRecord', { n: num(Number(ghost.record) || 0) })));
      const ghostLine = ghost.ahead ? t('ghostAhead') : tf('ghostGap', { n: num(Number(ghost.gap) || 0) });
      const gl = el('p', 'ko-pack-line', ghostLine);
      gl.dataset.ko = 'ghost-gap';
      ghostBox.appendChild(gl);
      const pct = Math.max(0, Math.min(100, Math.round((Number(ghost.progress) || 0) * 100)));
      const progress = el('p', 'ko-pack-line', tf('ghostProgress', { p: num(pct) }));
      progress.dataset.ko = 'ghost-progress';
      progress.dataset.progress = String(pct);
      ghostBox.appendChild(progress);
      const track = el('div', 'ko-pack-track');
      const fill = el('i', 'ko-pack-fill');
      fill.style.width = pct + '%';
      track.appendChild(fill);
      ghostBox.appendChild(track);
      body.appendChild(ghostBox);

      if (Number(golden.pending) > 0) {
        const gp = el('p', 'ko-pack-line ko-golden-pending', tf('goldenPending', { n: fmtBucks(Number(golden.pending) || 0) }));
        gp.dataset.ko = 'golden-pending';
        gp.dataset.bucks = String(Number(golden.pending) || 0);
        body.appendChild(gp);
      }
      for (const box of divePack2Boxes(st, interactive)) body.appendChild(box);
      details.appendChild(body);
      return details;
    }
    /* v19-79: Dive Pass, treasure maps and the badge wall live in their own
       boxes inside the dive pack panel; every control keeps a data-ko hook. */
    function divePack2Boxes(st, interactive) {
      const out = [];
      const p2 = (st && st.divePack2) || {};
      const pass = p2.pass || null;
      if (pass) {
        const box = el('div', 'ko-pack-box ko-pass-box');
        box.dataset.ko = 'dive-pass';
        box.dataset.level = String(Number(pass.level) || 0);
        box.dataset.xp = String(Number(pass.xp) || 0);
        box.appendChild(el('b', 'ko-pack-title', t('pack2PassTitle')));
        const lvLine = el('p', 'ko-pack-line', tf('pack2PassLevel', { n: num(Number(pass.level) || 0) }));
        lvLine.dataset.ko = 'pass-level';
        box.appendChild(lvLine);
        const maxed = Number(pass.level) >= Number(pass.maxLevel);
        const xpLine = el('p', 'ko-soft', maxed ? t('pack2PassMax') : tf('pack2PassXp', { a: num(Number(pass.xp) || 0), b: num(Number(pass.nextAt) || 0) }));
        xpLine.dataset.ko = 'pass-xp';
        box.appendChild(xpLine);
        const rewards = Array.isArray(pass.rewards) ? pass.rewards : [];
        const row = el('div', 'ko-pack-row ko-pass-row');
        let shown = 0;
        for (const r of rewards) {
          if (!r.claimed && !r.claimable) continue;
          shown += 1;
          const parts = [];
          if (r.bucks > 0) parts.push('+' + num(r.bucks) + ' ✦');
          if (r.gems > 0) parts.push('+' + num(r.gems) + ' ◆');
          if (r.kp > 0) parts.push('+' + num(r.kp) + ' KP');
          if (r.fragments > 0) parts.push(tf('capsuleFragments', { n: num(r.fragments) }));
          if (r.capsule > 0) parts.push(t('capsuleReady'));
          const txt = tf('pack2PassLevel', { n: num(r.level) }) + ' · ' + parts.join(' · ');
          if (r.claimed) {
            const chip = el('span', 'ko-pass-claimed', txt + ' ✓');
            chip.dataset.ko = 'pass-claimed-' + r.level;
            row.appendChild(chip);
          } else if (interactive) {
            const b = button(txt, 'pass-claim-' + r.level, 'ko-btn ko-pack-button ko-primary', () => {
              divePackAction('claimPass', [r.level], (x) => tf('pack2PassClaimNote', { n: num(Number(x.level) || r.level) }));
            });
            b.dataset.level = String(r.level);
            row.appendChild(b);
          } else {
            row.appendChild(el('span', 'ko-pass-claimed', txt));
          }
        }
        if (shown) box.appendChild(row);
        out.push(box);
      }
      const maps = p2.maps || null;
      if (maps) {
        const box = el('div', 'ko-pack-box ko-maps-box');
        box.dataset.ko = 'treasure-map';
        box.dataset.pieces = String(Number(maps.pieces) || 0);
        box.dataset.ready = maps.ready ? 'true' : 'false';
        box.dataset.dugToday = maps.dugToday ? 'true' : 'false';
        box.appendChild(el('b', 'ko-pack-title', t('pack2MapsTitle')));
        const piecesLine = el('p', 'ko-pack-line', tf('pack2MapsPieces', { n: num(Number(maps.pieces) || 0) }));
        piecesLine.dataset.ko = 'map-pieces';
        box.appendChild(piecesLine);
        if (maps.ready) box.appendChild(el('p', 'ko-soft', t('pack2MapsReady')));
        else if (maps.dugToday) box.appendChild(el('p', 'ko-soft', t('pack2MapsDug')));
        else box.appendChild(el('p', 'ko-soft', t('pack2MapsHint')));
        if (maps.reward) box.appendChild(el('p', 'ko-soft', tf('pack2DigNote', { bucks: fmtBucks(Number(maps.reward.bucks) || 0), gems: num(Number(maps.reward.gems) || 0), kp: num(Number(maps.reward.kp) || 0) })));
        if (interactive && maps.ready) {
          box.appendChild(button(t('pack2MapsDig'), 'dig-treasure', 'ko-btn ko-pack-button ko-primary', () => {
            divePackAction('digTreasure', [], (r) => tf('pack2DigNote', { bucks: fmtBucks((r.reward && r.reward.bucks) || 0), gems: num((r.reward && r.reward.gems) || 0), kp: num((r.reward && r.reward.kp) || 0) }));
          }));
        }
        out.push(box);
      }
      const badges = p2.badges || null;
      if (badges && Array.isArray(badges.rows)) {
        const box = el('div', 'ko-pack-box ko-badge-box');
        box.dataset.ko = 'badge-wall';
        box.dataset.earned = String(Number(badges.earned) || 0);
        box.dataset.total = String(Number(badges.total) || 0);
        box.appendChild(el('b', 'ko-pack-title', t('pack2BadgesTitle')));
        box.appendChild(el('p', 'ko-soft', tf('pack2BadgesCount', { a: num(Number(badges.earned) || 0), b: num(Number(badges.total) || 0) })));
        const grid = el('div', 'ko-badge-grid');
        for (const row of badges.rows) {
          const chip = el('span', row.earned ? 'ko-badge ko-badge-on' : 'ko-badge ko-badge-off', row.earned ? String(row.name || row.id) : t('pack2BadgeLocked'));
          chip.dataset.ko = 'badge';
          chip.dataset.id = String(row.id || '');
          chip.dataset.earned = row.earned ? 'true' : 'false';
          if (row.desc) chip.title = String(row.desc);
          grid.appendChild(chip);
        }
        box.appendChild(grid);
        out.push(box);
      }
      return out;
    }
    function packSummaryNotes(st, c) {
      const out = [];
      const wager = c && c.wager;
      if (wager && wager.settled) out.push({ ko: 'summary-wager', text: tf('summaryWager', { n: fmtBucks(Number(wager.payout) || 0) }), dataset: { payout: String(Number(wager.payout) || 0), stake: String(Number(wager.stake) || 0) } });
      const golden = c && c.golden;
      if (golden && (golden.hit || Number(golden.paid) > 0)) {
        const amount = Number(golden.paid) || Number(golden.bucks) || 0;
        out.push({ ko: 'summary-golden', text: tf('summaryGolden', { n: fmtBucks(amount) }), dataset: { bucks: String(amount) } });
      }
      if (c && Number(c.capsuleReady) > 0) out.push({ ko: 'summary-capsule', text: t('summaryCapsule'), dataset: { ready: String(Number(c.capsuleReady) || 0) } });
      return out;
    }
    function snowballRecords(st, rec) {
      const life = (st && st.lifetime) || {};
      const rows = [];
      const add = (kind, label, value, unit) => {
        const number = Number(value);
        if (Number.isFinite(number) && number > 0) rows.push({ kind, label, value: Math.round(number), unit: unit || '' });
      };
      /* Only genuine save records belong here.  Milestone targets and the
         current-day answer ledger are progress/goals, not personal records. */
      add('best', t('collectionRecordBest'), Math.max(Number(life.best) || 0, Number(rec && rec.best) || 0), ' m');
      add('streak', t('streakMax') + ' · ' + t('today'), st && st.today && st.today.bestStreak);
      add('dives', t('collectionRecordDives'), life.dives);
      add('correct', t('collectionRecordCorrect'), life.correct);
      return rows;
    }
    function entryView(st) {
      const wrap = el('div', 'ko-card ko-entry');
      wrap.dataset.ko = 'entry';
      const top = el('div', 'ko-entry-top');
      const tokens = el('div', 'ko-entry-tokens');
      const tokenChip = (cls, icon, value) => {
        const c = el('span', 'ko-token-chip ' + cls);
        const ic = el('span', 'ko-token-icon', icon);
        ic.setAttribute('aria-hidden', 'true');
        c.appendChild(ic);
        c.appendChild(el('b', 'ko-token-value', value));
        return c;
      };
      tokens.appendChild(tokenChip('ko-token-gems', '◆', num(st.gems)));
      tokens.appendChild(tokenChip('ko-token-bucks', '✦', fmtBucks(st.bucks || 0)));
      top.appendChild(tokens);
      top.appendChild(button(t('shopBtn'), 'open-shop', 'ko-shop-btn', () => { drawerOpen = true; paint(); }));
      wrap.appendChild(top);
      const head = el('div', 'ko-entry-head');
      const av = el('div', 'ko-avatar-wrap');
      paintKrill(av, 5, st.skins.equipped, (st.accessories && st.accessories.equipped) || 'none');
      head.appendChild(av);
      const titles = el('div', 'ko-entry-titles');
      titles.appendChild(el('h3', 'ko-title', t('brand')));
      titles.appendChild(el('p', 'ko-sub', t('brandSub')));
      head.appendChild(titles);
      wrap.appendChild(head);
      const bestNow = num((st.lifetime && st.lifetime.best) || 0);
      const bestLine = el('p', 'ko-entry-best', tf('bestLine', { n: bestNow }));
      bestLine.dataset.ko = 'best-line';
      wrap.appendChild(bestLine);
      const rec = st.record || { best: (st.lifetime && st.lifetime.best) || 0, today: (st.today && st.today.depth) || 0, gap: 0 };
      const recLine = el('p', 'ko-soft ko-entry-today', tf('entryToday', { today: num(rec.today || 0), best: num(rec.best || 0) }));
      recLine.dataset.ko = 'entry-record';
      recLine.dataset.today = String(Number(rec.today) || 0);
      recLine.dataset.best = String(Number(rec.best) || 0);
      wrap.appendChild(recLine);
      const memory = el('div', 'ko-card ko-snowball-memory');
      memory.dataset.ko = 'snowball-memory';
      memory.dataset.bestDepth = String(Number(st.lifetime && st.lifetime.best) || Number(rec.best) || 0);
      memory.appendChild(el('div', 'ko-snowball-title', t('snowballTitle')));
      const marks = snowballRecords(st, rec);
      memory.dataset.bestMarks = marks.map((mark) => mark.value).join(',');
      const markBox = el('div', 'ko-snowball-marks');
      for (const record of marks) {
        const mark = el('span', 'ko-snowball-mark');
        mark.dataset.ko = 'snowball-mark'; mark.dataset.kind = record.kind; mark.dataset.value = String(record.value);
        if (record.kind === 'best') mark.dataset.depth = String(record.value);
        mark.setAttribute('aria-label', record.label + ': ' + num(record.value) + record.unit);
        mark.appendChild(el('span', 'ko-snowball-label', record.label));
        mark.appendChild(el('b', 'ko-snowball-value', num(record.value) + record.unit));
        markBox.appendChild(mark);
      }
      if (marks.length) memory.appendChild(markBox);
      else memory.appendChild(el('p', 'ko-soft ko-snowball-empty', t('snowballEmpty')));
      wrap.appendChild(memory);
      if (!free) wrap.appendChild(divePackPanel(st, null, true));
      const cbInfo = comebackInfo(st);
      if (cbInfo) {
        const cbLine = el('p', 'ko-soft ko-comeback-note', cbInfo.text);
        cbLine.dataset.ko = 'comeback-note';
        cbLine.dataset.active = cbInfo.active ? 'true' : 'false';
        wrap.appendChild(cbLine);
      }
      const ms = st.milestone || { step: 500, paid: [], next: 500, prev: 0, pct: 0, nextBucks: 1, nextKp: 0 };
      const mbox = el('div', 'ko-milestone-entry');
      mbox.dataset.ko = 'milestone-entry';
      mbox.dataset.next = String(Number(ms.next) || 0);
      if (ms.next) {
        let mtext = tf('milestoneNext', { depth: num(ms.next), bucks: num(ms.nextBucks || 1) });
        if (Number(ms.nextKp) > 0) mtext += tf('milestoneKpNote', { kp: num(ms.nextKp) });
        mbox.appendChild(el('span', 'ko-milestone-text', mtext));
        const mbar = el('div', 'ko-milestone-bar');
        const mfill = el('i', 'ko-milestone-fill');
        mfill.style.width = Math.max(0, Math.min(100, Number(ms.pct) || 0)) + '%';
        mbar.appendChild(mfill);
        mbox.appendChild(mbar);
      } else {
        mbox.appendChild(el('span', 'ko-milestone-text', t('milestoneDone')));
      }
      wrap.appendChild(mbox);
      const missions = missionBox(st);
      if (missions) wrap.appendChild(missions);
      const closedEntry = st.answered >= st.dayPrompts;
      const line = closedEntry
        ? t('summaryTitle') + ' · ' + tf('divesToday', { n: num(st.divesToday || 0) })
        : st.answered > 0
          ? num(st.remaining) + ' ' + t('of') + ' ' + num(st.dayPrompts) + ' · ' + t('today')
          : tf('divesToday', { n: num(st.divesToday || 0) });
      wrap.appendChild(el('p', 'ko-closed', line));
      const nextDiveCost = closedEntry ? Math.min(KO.CONSECUTIVE_DIVE_COST || 3, Math.max(0, Math.floor(Number(st.bucks) || 0))) : 0;
      if (nextDiveCost > 0) {
        const costLine = el('p', 'ko-soft ko-dive-cost', tf('diveCostNote', { n: num(nextDiveCost) }));
        costLine.dataset.ko = 'dive-cost';
        costLine.dataset.cost = String(nextDiveCost);
        wrap.appendChild(costLine);
      }
      if (st.dailyBonusAvailable) {
        const bonus = el('p', 'ko-soft ko-daily-bonus', t('dailyBonus'));
        bonus.dataset.ko = 'daily-bonus-entry';
        bonus.dataset.available = 'true';
        wrap.appendChild(bonus);
      }
      if (Number(st.streak) > 0) {
        const mult = Number(st.streakMult) || (KO.streakMultFor ? KO.streakMultFor(st.streak) : 1);
        const multText = (Math.round(mult * 10) / 10).toFixed(1).replace(/\.0$/, '');
        const sline = el('p', 'ko-soft ko-entry-streak', tf('entryStreak', { n: num(st.streak), mult: multText }));
        sline.dataset.ko = 'entry-streak';
        sline.dataset.streak = String(st.streak);
        sline.dataset.mult = multText;
        wrap.appendChild(sline);
      }
      const daily = st.daily || { count: 0, best: 0, lastDay: '', claimed: [], nextRewardIn: 0, nextReward: { day: 1, kp: 1, gems: 0, bucks: 0 }, claimable: null };
      const dailyBox = el('div', 'ko-daily-box');
      dailyBox.dataset.ko = 'daily-streak';
      dailyBox.dataset.count = String(Number(daily.count) || 0);
      const dhead = el('div', 'ko-daily-head');
      dhead.appendChild(el('b', 'ko-daily-title', t('dailyTitle')));
      dhead.appendChild(el('span', 'ko-daily-count', tf('dailyCount', { n: num(Number(daily.count) || 0), b: num(Number(daily.best) || 0) })));
      dailyBox.appendChild(dhead);
      const bar = el('div', 'ko-daily-bar');
      const fill = el('i', 'ko-daily-fill');
      const nextIn = Math.max(0, Number(daily.nextRewardIn) || 0);
      const totalDays = Math.max(1, (Number(daily.count) || 0) + nextIn);
      fill.style.width = Math.max(0, Math.min(100, Math.round(((Number(daily.count) || 0) / totalDays) * 100))) + '%';
      bar.appendChild(fill);
      dailyBox.appendChild(bar);
      dailyBox.appendChild(el('span', 'ko-daily-next', tf('dailyNext', { n: num(nextIn) })));
      if (daily.claimable) {
        const claimBtn = button(tf('dailyClaim', { kp: num(daily.claimable.kp), gems: num(daily.claimable.gems), bucks: num(daily.claimable.bucks) }), 'daily-claim', 'ko-btn ko-daily-claim', () => {
          const h = host();
          if (!h || typeof h.claimDailyStreak !== 'function') { dailyMsg = t('dailyClaimErr'); paint(); return; }
          const r = h.claimDailyStreak();
          if (r && r.ok === true && r.reward) dailyMsg = tf('dailyClaimOk', { kp: num(r.reward.kp), gems: num(r.reward.gems), bucks: num(r.reward.bucks) });
          else dailyMsg = (r && r.reason === 'finish a dive today to claim') ? t('dailyClaimWait') : t('dailyClaimErr');
          paint();
        });
        claimBtn.dataset.ko = 'daily-claim';
        dailyBox.appendChild(claimBtn);
      }
      if (dailyMsg) {
        const dm = el('p', 'ko-soft ko-daily-msg', dailyMsg);
        dm.dataset.ko = 'daily-msg';
        dailyBox.appendChild(dm);
      }
      wrap.appendChild(dailyBox);
      const zoneNow = st.zone;
      if (zoneNow) {
        const zl = el('div', 'ko-zone-line');
        zl.dataset.ko = 'zone-line';
        zl.dataset.zone = zoneNow.id || 'sunlit';
        zl.appendChild(el('span', 'ko-zone-chip', tf('zoneNow', { name: locName(zoneNow) })));
        if (zoneNow.hazard) zl.appendChild(el('span', 'ko-hazard-chip', tf('hazardNow', { name: locName(zoneNow.hazard) })));
        const pat = (KO.PATTERN_BY_ID || {})[st.patternOfDay];
        if (pat) zl.appendChild(el('span', 'ko-pattern-chip', tf(st.patternBonusActive ? 'patternFeaturedNow' : 'patternNow', { name: locName(pat) })));
        const sc = (KO.SCENE_BY_ID || {})[st.scene];
        if (sc) zl.appendChild(el('span', 'ko-scene-chip', tf('sceneLabel', { name: locName(sc) })));
        wrap.appendChild(zl);
      }
      const stats = el('div', 'ko-stats');
      const stat = (label, value) => {
        const d = el('div', 'ko-stat');
        d.appendChild(el('span', 'ko-stat-label', label));
        d.appendChild(el('b', 'ko-stat-value', value));
        stats.appendChild(d);
      };
      stat(t('today'), num(st.answered) + ' / ' + num(st.dayPrompts));
      stat(t('gems'), num(st.gems));
      stat(t('bucks'), fmtBucks(st.bucks || 0));
      stat(t('kp'), num(st.kp));
      wrap.appendChild(stats);
      const finds = todayFindsEl();
      if (finds) wrap.appendChild(finds);
      const tabs = el('div', 'ko-entry-tabs');
      tabs.dataset.ko = 'entry-tabs';
      const tabClassic = button(t('tabClassic'), 'tab-classic', 'ko-tab' + ((!free && st.mode !== 'unlimited') ? ' ko-tab-on' : ''), () => startDay());
      const tabEndless = button(t('tabEndless'), 'tab-endless', 'ko-tab' + (free ? ' ko-tab-on' : ''), () => startFree());
      tabs.appendChild(tabClassic);
      tabs.appendChild(el('span', 'ko-tab-sep', '|'));
      tabs.appendChild(tabEndless);
      wrap.appendChild(tabs);
      const picker = el('div', 'ko-mode-picker');
      picker.dataset.ko = 'mode-picker';
      picker.appendChild(el('p', 'ko-soft ko-mode-pick-title', t('modePick')));
      const modeDefs = [
        ['classic', 'mode-classic', t('modeClassic'), t('modeClassicNote')],
        ['balatro', 'mode-balatro', t('modeBalatro'), t('modeBalatroNote')],
        ['unlimited', 'free', t('modeUnlimited'), t('modeUnlimitedNote')]
      ];
      for (const [id, key, label, note] of modeDefs) {
        const card = el('div', 'ko-mode-card');
        card.dataset.ko = 'mode-card';
        card.dataset.mode = id;
        card.dataset.current = (!free && st.mode === id) ? 'true' : (free && id === 'unlimited') ? 'true' : 'false';
        card.appendChild(el('b', 'ko-mode-name', label));
        card.appendChild(el('span', 'ko-mode-note', note));
        const btn = button(label, key, id === 'balatro' ? 'ko-primary' : '', () => {
          if (id === 'unlimited') startFree(); else startDay(id);
        });
        card.appendChild(btn);
        picker.appendChild(card);
      }
      wrap.appendChild(picker);
      if (!st.shopUnlocked && st.mode !== 'classic') {
        const lock = el('p', 'ko-soft ko-shop-lock', t('shopLocked'));
        lock.dataset.ko = 'shop-locked';
        wrap.appendChild(lock);
      }
      const row = el('div', 'ko-row ko-entry-row');
      if (closedEntry || st.answered > 0) {
        const classicKey = closedEntry ? 'dive-again' : 'resume';
        row.appendChild(button(t('beginDescent'), classicKey, 'ko-primary ko-begin', () => startDay()));
      } else {
        row.appendChild(button(t('beginDescent'), 'begin-descent', 'ko-primary ko-begin', () => startDay()));
      }
      row.appendChild(button(t('collection'), 'open-collection', '', () => { collectionOpen = true; paint(); }));
      row.appendChild(button(t('skillsBtn'), 'open-skills', '', () => { skillsOpen = true; skillSelected = ''; skillMsg = ''; skillsFullscreen = false; skillZoom = 0.6; skillPanX = 0; skillPanY = 0; skillFocusPending = true; paint(); }));
      row.appendChild(button(t('codexBtn'), 'open-codex', '', () => { codexOpen = true; paint(); }));
      row.appendChild(button(t('scenesBtn'), 'open-scenes', '', () => { scenesOpen = true; sceneMsg = ''; paint(); }));
      wrap.appendChild(row);
      return wrap;
    }
    function askView(st) {
      const wrap = el('div', 'ko-card ko-ask ko-ask-shell');
      wrap.dataset.ko = 'ask';
      wrap.dataset.prompt = current.id;
      wrap.dataset.rarity = current.rarity;
      wrap.dataset.mode = free ? 'free' : 'daily';
      wrap.dataset.modeName = free ? 'endless' : 'classic';
      wrap.dataset.air = free ? String(air) : '';
      wrap.dataset.clock = clockStarted ? 'running' : 'idle';
      wrap.dataset.clockStarted = clockStarted ? 'true' : 'false';
      const promptList = (st && Array.isArray(st.prompts)) ? st.prompts : [];
      const promptPos = promptList.findIndex((p) => p.id === current.id) + 1;
      const bossNow = !free && promptPos > 0 && promptPos === Number((st && st.bossPromptNo) || 7);
      wrap.dataset.boss = bossNow ? 'true' : 'false';
      wrap.dataset.promptNo = String(promptPos);
      if (bossNow) wrap.classList.add('ko-boss');
      if (bossNow && overlay) overlay.classList.add('ko-boss-pulse');
      const card = el('div', 'ko-prompt-card');
      card.dataset.ko = 'prompt-card';
      const head = el('div', 'ko-ask-head');
      const diff = el('div', 'ko-diff', t(difficultyFor(current)));
      diff.dataset.ko = 'difficulty';
      head.appendChild(diff);
      card.appendChild(head);
      if (bossNow) {
        const bossInfo = (st && st.boss && st.boss.id) ? st.boss : (KO.bossFor ? KO.bossFor(st && st.level) : null) || { id: 'deep-cut', name: { en: 'Deep Cut', es: 'Deep Cut', fr: 'Deep Cut' } };
        const bossId = bossInfo.id || 'deep-cut';
        const bossName = locName(bossInfo) || t('bossLabel');
        const boss = el('div', 'ko-boss-banner');
        const crown = el('span', 'ko-boss-crown');
        crown.dataset.ko = 'boss-crown';
        crown.setAttribute('aria-hidden', 'true');
        crown.appendChild(el('i', 'ko-boss-crown-px'));
        boss.appendChild(crown);
        boss.dataset.ko = 'boss-prompt';
        boss.dataset.boss = bossId;
        const titleText = bossId === 'deep-cut' ? t('bossTitle') : tf('bossTitleNamed', { name: String(bossName).toUpperCase() });
        boss.appendChild(el('b', 'ko-boss-title', titleText));
        boss.appendChild(el('span', 'ko-boss-label', bossId === 'deep-cut' ? t('bossLabel') : bossName));
        boss.appendChild(el('span', 'ko-boss-note', t('bossNote')));
        card.appendChild(boss);
      }
      const evBanner = lastEvent ? eventBanner(lastEvent) : null;
      if (evBanner) card.appendChild(evBanner);
      const prompt = el('div', 'ko-prompt', KO.label(current, short()));
      prompt.dataset.ko = 'prompt';
      card.appendChild(prompt);
      card.appendChild(el('p', 'ko-hint', t('hint')));
      if (!free && st && st.golden && st.golden.active && st.golden.promptId === current.id) {
        const golden = el('div', 'ko-golden-question', tf('goldenLine', { n: fmtBucks(st.golden.bucks || 0) }));
        golden.dataset.ko = 'golden-question';
        golden.dataset.prompt = current.id;
        golden.dataset.bucks = String(Number(st.golden.bucks) || 0);
        card.appendChild(golden);
      }
      if (!free && st && st.divePack && st.divePack.powerups && st.divePack.powerups.active && st.divePack.powerups.active.id && st.divePack.powerups.active.promptId === current.id) {
        const active = st.divePack.powerups.active;
        const armed = el('div', 'ko-powerup-active ko-pack-line', tf('powerupArmed', { name: powerupLabel(active.id) }));
        armed.dataset.ko = 'powerup-active';
        armed.dataset.powerup = active.id;
        card.appendChild(armed);
      }
      const frLine = !free ? friendsLine(st && st.friends) : null;
      if (frLine) card.appendChild(frLine);
      if (levelNote) card.appendChild(el('p', 'ko-levelup', levelNote));
      for (const note of resultNotesFor(lastAnswerResult)) {
        const rn = el('p', 'ko-result-note', note.text);
        rn.dataset.ko = note.ko;
        if (note.dataset) for (const k of Object.keys(note.dataset)) rn.dataset[k] = String(note.dataset[k]);
        if (note.ko === 'oceanic-note') {
          const wave = el('span', 'ko-oceanic-wave');
          wave.setAttribute('aria-hidden', 'true');
          wave.appendChild(el('i'));
          wave.appendChild(el('i'));
          wave.appendChild(el('i'));
          rn.appendChild(wave);
        }
        card.appendChild(rn);
      }
      if (ballastNote) {
        const bn = el('p', 'ko-ballast-note', ballastNote);
        bn.dataset.ko = 'ballast-note';
        card.appendChild(bn);
      }
      const alertMsg = refusedMsg || duplicateMsg || '';
      const err = el('p', 'ko-error', alertMsg);
      err.dataset.ko = 'duplicate';
      err.setAttribute('role', 'alert');
      if (!alertMsg) err.hidden = true;
      card.appendChild(err);
      wrap.appendChild(card);
      if (!free && !clockStarted) wrap.appendChild(divePackPanel(st, current.id, true));
      if (!free && !clockStarted) {
        const startWrap = el('div', 'ko-start-wrap');
        const count = el('div', 'ko-clock-count', tf('clockStarting', { n: String(clockCountdown > 0 ? clockCountdown : COUNTDOWN_START) }));
        count.dataset.ko = 'clock-count';
        count.setAttribute('role', 'status');
        startWrap.appendChild(count);
        const start = button(t('clockStart'), 'clock-start', 'ko-primary ko-start', () => startClock());
        startWrap.appendChild(start);
        startWrap.appendChild(el('p', 'ko-clock-hint', t('clockHint')));
        wrap.appendChild(startWrap);
      } else {
        const bar = el('div', 'ko-dive-bar');
        const row = el('div', 'ko-row ko-input-row');
        if (clockStarted) {
          const clock = el('div', 'ko-clock');
          clock.dataset.ko = 'clock';
          clock.setAttribute('role', 'timer');
          clock.setAttribute('aria-label', t('timer'));
          const packActive = st && st.divePack && st.divePack.powerups && st.divePack.powerups.active;
          if (packActive && packActive.id && packActive.promptId === current.id) clock.dataset.powerup = packActive.id;
          const segs = [];
          for (let i = 0; i < CLOCK_SEGMENTS; i += 1) {
            const seg = el('i', 'ko-clock-seg');
            seg.style.transform = 'rotate(' + (i * 30) + 'deg) translateY(-18px)';
            clock.appendChild(seg);
            segs.push(seg);
          }
          const numEl = el('b', 'ko-clock-num', String(Math.ceil(((st && (st.effectiveTimerMs || st.timerMs)) || KO.TIMER_MS) / 1000)));
          clock.appendChild(numEl);
          const frost = el('span', 'ko-clock-frost', '');
          frost.dataset.ko = 'clock-frost';
          frost.setAttribute('aria-hidden', 'true');
          frost.hidden = true;
          frost.appendChild(el('i', 'ko-clock-ice', ''));
          frost.appendChild(el('i', 'ko-clock-shimmer', ''));
          clock.appendChild(frost);
          const flakes = el('span', 'ko-clock-flakes', '');
          flakes.dataset.ko = 'clock-flakes';
          flakes.setAttribute('aria-hidden', 'true');
          flakes.hidden = true;
          for (let i = 0; i < 6; i += 1) {
            const flake = el('i', 'ko-clock-flake', '❄');
            flake.style.setProperty('--f', String(i));
            flakes.appendChild(flake);
          }
          clock.appendChild(flakes);
          const freeze = el('span', 'ko-clock-freeze', '');
          freeze.dataset.ko = 'clock-freeze';
          freeze.hidden = true;
          clock.appendChild(freeze);
          clockRefs = { clock, num: numEl, segs, freeze, frost, flakes };
          row.appendChild(clock);
        }
        if (free) {
          const meter = el('div', 'ko-air');
          meter.dataset.ko = 'air';
          meter.dataset.air = String(air);
          meter.dataset.airPct = String(airPct());
          meter.setAttribute('role', 'meter');
          meter.setAttribute('aria-valuemin', '0');
          meter.setAttribute('aria-valuemax', String(airMax));
          meter.setAttribute('aria-valuenow', String(air));
          meter.setAttribute('aria-label', tf('airAria', { n: num(air) }));
          meter.appendChild(el('span', 'ko-air-label', t('air') + ' ' + airPct() + '%'));
          const bubbles = el('span', 'ko-air-bubbles');
          for (let i = 0; i < airMax; i += 1) bubbles.appendChild(el('i', 'ko-air-bubble' + (i < air ? ' ko-on' : '')));
          meter.appendChild(bubbles);
          row.appendChild(meter);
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
          if (duplicateMsg || refusedMsg) {
            duplicateMsg = null;
            refusedMsg = null;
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
        bar.appendChild(form);
        if (free) bar.appendChild(el('p', 'ko-soft ko-free-note', t('unlimited')));
        if (!free && clockStarted) {
          const p = el('p', 'ko-clock-hint', t('clockHint'));
          p.hidden = true;
          bar.appendChild(p);
        }
        wrap.appendChild(bar);
      }
      return wrap;
    }
    function summaryRows(st) {
      const rows = [];
      const byId = {};
      for (const ans of runAnswers) byId[ans.promptId] = ans;
      if (free) {
        for (const ans of runAnswers) {
          rows.push({
            promptId: ans.promptId,
            promptText: ans.prompt ? KO.label(ans.prompt, short()) : ans.promptId,
            answerText: ans.timedOut ? t('noCatchBadge') : (ans.text || '—'),
            depth: ans.depth || 0,
            rarity: ans.rarity,
            crit: ans.crit === true,
            status: ans.timedOut ? t('missed') : (ans.correct ? t('right') : t('wrong'))
          });
        }
        return rows;
      }
      const led = Object.assign({}, diveAnswered || {}, ledger());
      const prompts = (divePrompts && divePrompts.length) ? divePrompts : ((st && st.prompts) || []);
      for (const p of prompts) {
        const rec = led[p.id];
        const ans = byId[p.id];
        let answerText = '—';
        let status = t('noAnswer');
        let depth = 0;
        let crit = false;
        let rarity = p.rarity;
        if (ans) {
          answerText = ans.timedOut ? t('noCatchBadge') : (ans.text || '—');
          status = ans.timedOut ? t('missed') : (ans.correct ? t('right') : t('wrong'));
          depth = ans.depth || 0;
          crit = ans.crit === true;
          rarity = ans.rarity || p.rarity;
        } else if (rec) {
          answerText = (typeof rec.text === 'string' && rec.text) ? rec.text : (rec.correct ? t('right') : t('noCatchBadge'));
          status = rec.correct ? t('right') : t('missed');
          depth = rec.depth || 0;
          crit = rec.crit === true;
          rarity = rec.rarity || p.rarity;
        }
        rows.push({ promptId: p.id, promptText: KO.label(p, short()), answerText, depth, crit, status, rarity });
      }
      return rows;
    }
    function summaryText(st, depth) {
      const rowsForTotal = summaryRows(st);
      const totalDepth = rowsForTotal.reduce((a, r) => a + (Number(r.depth) || 0), 0);
      const lines = [t('title') + ' · ' + t(free ? 'summaryPractice' : 'summaryTitle') + ' · ' + t('summaryDeepest') + ' ' + num(depth) + ' m · ' + tf('summaryTotal', { n: num(totalDepth) })];
      if (!free && closing) {
        const kp = runAnswers.reduce((a, x) => a + (Number(x.kp) || 0), 0);
        lines.push('+' + num(closing.totalXp || 0) + ' ' + t('xp') + ' · +' + num(kp) + ' ' + t('kp') + ' · +' + num(closing.gems || 0) + ' ' + t('gems') + ' · +' + num(closing.bucks || 0) + ' ' + t('bucks'));
      }
      for (const row of rowsForTotal) lines.push(row.promptText + ' → ' + row.answerText + ' (' + num(row.depth) + ' m)');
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
    function soCloseFor(r, promptId, typed, timedOut, promptText, streakHint) {
      const st = statusNow() || {};
      const record = Math.max(0, Number(st.record && st.record.best) || 0);
      const depth = Math.max(0, Number(free ? freeDepth : (st.depth || 0)) || 0);
      const shortM = Math.max(0, Math.round(record - depth));
      let answer = '';
      try { const rev = KO.reveal ? KO.reveal(promptId, short()) : null; if (rev && rev.text) answer = String(rev.text); } catch (_) {}
      const typedStr = String(typed == null ? '' : typed).trim();
      const isLetter = (ch) => /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(ch);
      let pattern = '', missing = 0, answerLetters = 0, typedLetters = 0, matched = 0;
      for (let i = 0; i < answer.length; i += 1) {
        const ch = answer[i];
        if (isLetter(ch)) {
          answerLetters += 1;
          if (i < typedStr.length && typedStr[i].toLowerCase() === ch.toLowerCase()) { pattern += ch.toUpperCase(); matched += 1; }
          else { pattern += '_'; missing += 1; }
        } else {
          pattern += ch === ' ' ? ' ' : ch;
        }
      }
      for (let i = 0; i < typedStr.length; i += 1) if (isLetter(typedStr[i])) typedLetters += 1;
      const wrong = Math.max(0, typedLetters - matched);
      let near = null;
      const streak = Number.isFinite(Number(streakHint)) ? Number(streakHint) : (Number.isFinite(Number(r && r.streakBefore)) ? Number(r.streakBefore) : (Number(st.streak) || 0));
      const goals = [3, 5, 6, 10, 15, 20, 30, 50, 100];
      const nextGoal = goals.find((g) => g > streak);
      if (nextGoal && nextGoal - streak === 1) near = { kind: 'streak', n: 1, goal: nextGoal };
      if (!near && Array.isArray(st.missions)) {
        for (const m of st.missions) {
          if (!m || m.done || m.claimed) continue;
          const rem = Math.max(0, (Number(m.goal) || 0) - (Number(m.progress) || 0));
          if (rem === 1) { near = { kind: 'mission', n: 1, goal: Number(m.goal) || 0, id: m.id || '', name: locName(m) || '' }; break; }
        }
      }
      return { record: record, depth: depth, short: shortM, pattern: pattern, missing: missing, wrong: wrong, answerLetters: answerLetters, typedLetters: typedLetters, near: near, timedOut: timedOut === true, typed: typedStr, answerLength: answer.length, promptText: promptText || '' };
    }
    function showSoClose(r, promptId, typed, timedOut, promptText, streakHint) {
      const sc = soCloseFor(r, promptId, typed, timedOut, promptText, streakHint);
      playDiveCue('almost', { ratio: depthRatio(currentDepth) });
      verdict = { timedOut: timedOut === true, correct: false, promptId: promptId, typed: String(typed || ''), promptText: promptText || '', result: r, finished: !!(r && r.finished), soClose: sc, airDrop: free && timedOut === true ? 1 : 0 };
      mode = 'verdict'; current = null; clockStarted = false; duplicateMsg = null; refusedMsg = null;
      paint();
      stopVerdict();
      verdictTimer = setTimeout(() => { verdictTimer = null; advanceVerdict(); }, SO_CLOSE_MS);
    }
    function verdictView() {
      const wrap = el('div', 'ko-card ko-verdict');
      wrap.dataset.ko = 'verdict';
      wrap.dataset.air = String(air);
      const v = verdict || {};
      const correct = v.correct === true;
      wrap.dataset.correct = correct ? 'true' : 'false';
      wrap.dataset.soClose = 'false';
      if (correct) {
        const tier = v.tier || 'common';
        const depthN = Number(v.depth) || 0;
        const pts = Number.isFinite(Number(v.pts)) ? Number(v.pts) : Math.round(depthN / 10);
        const interest = Number(v.interest) || 0;
        wrap.dataset.tier = tier;
        wrap.dataset.depth = String(Math.round(depthN));
        wrap.dataset.pts = String(pts);
        wrap.dataset.interest = String(interest);
        wrap.classList.add('ko-verdict-good', 'ko-r-' + tier);
        const tierEl = el('div', 'ko-verdict-tier', rarityName(tier));
        tierEl.dataset.ko = 'verdict-tier';
        wrap.appendChild(tierEl);
        const ptsEl = el('div', 'ko-verdict-pts', tf('sinkPts', { n: num(pts) }));
        ptsEl.dataset.ko = 'verdict-pts';
        wrap.appendChild(ptsEl);
        if (Number(v.comboMult) > 1 || Number(v.combo) >= 2) {
          const cm = el('div', 'ko-verdict-combo ko-combo-pop' + (Number(v.comboMult) >= 1.5 ? ' ko-combo-max' : ''), tf('comboPop', { mult: num(Number(v.comboMult) || 1) }));
          cm.dataset.ko = 'verdict-combo';
          cm.dataset.combo = String(Number(v.combo) || 0);
          cm.dataset.mult = String(Number(v.comboMult) || 1);
          wrap.appendChild(cm);
        }
        if (v.perfect === true) {
          const pf = el('div', 'ko-verdict-perfect-badge ko-perfect-pop', t('perfectDive'));
          pf.dataset.ko = 'verdict-perfect-badge';
          wrap.appendChild(pf);
        }
        if (v.quick === true) {
          const qb = el('div', 'ko-verdict-quick', t('quickBadge') + ' +' + num(Number(v.quickKp) || 1) + ' KP');
          qb.dataset.ko = 'verdict-quick';
          qb.dataset.kp = String(Number(v.quickKp) || 1);
          wrap.appendChild(qb);
        }
        if (Array.isArray(v.milestones) && v.milestones.length) {
          for (const m of v.milestones) {
            const mb = el('div', 'ko-verdict-milestone', tf('milestoneBurst', { depth: num(m.depth) }) + ' +' + num(m.bucks || 0) + ' ' + t('bucks') + (Number(m.kp) > 0 ? ' · +' + num(m.kp) + ' ' + t('kp') : ''));
            mb.dataset.ko = 'verdict-milestone';
            mb.dataset.depth = String(Number(m.depth) || 0);
            mb.dataset.bucks = String(Number(m.bucks) || 0);
            mb.dataset.kp = String(Number(m.kp) || 0);
            wrap.appendChild(mb);
          }
        }
        if (v.loot && v.loot.type) {
          const lt = v.loot;
          const ltxt = lt.type === 'jackpot'
            ? tf('jackpotLine', { bucks: num(lt.bucks || 0), gems: num(lt.gems || 0), kp: num(lt.kp || 0) })
            : lt.type === 'chest' ? tf('dropChest', { bucks: num(lt.bucks || 0) }) : tf('dropGems', { gems: num(lt.gems || 0) });
          const lb = el('div', 'ko-verdict-loot' + (lt.type === 'jackpot' ? ' ko-jackpot' : ''), ltxt);
          lb.dataset.ko = 'verdict-loot';
          lb.dataset.type = lt.type;
          lb.dataset.bucks = String(Number(lt.bucks) || 0);
          lb.dataset.gems = String(Number(lt.gems) || 0);
          lb.dataset.kp = String(Number(lt.kp) || 0);
          wrap.appendChild(lb);
        }
        if (v.recordBroken === true) {
          const rb = el('div', 'ko-verdict-record ko-record-pop', tf('recordBrokenLine', { n: num(v.recordNow || v.depth || 0) }));
          rb.dataset.ko = 'verdict-record';
          rb.dataset.depth = String(Number(v.recordNow || v.depth) || 0);
          wrap.appendChild(rb);
        }
        if (v.pattern && v.pattern.bonus === true) {
          const pb = el('div', 'ko-verdict-pattern', t('patternBonusHit'));
          pb.dataset.ko = 'verdict-pattern';
          wrap.appendChild(pb);
        }
        if (v.zone && v.zone.promptBonus === true) {
          const zb = el('div', 'ko-verdict-zonebonus', t('zonePromptBonus'));
          zb.dataset.ko = 'verdict-zonebonus';
          wrap.appendChild(zb);
        }
        const sinkEl = el('div', 'ko-verdict-sink');
        sinkEl.dataset.ko = 'verdict-sink';
        const coin = el('span', 'ko-buck-icon', '✦');
        coin.setAttribute('aria-hidden', 'true');
        sinkEl.appendChild(coin);
        sinkEl.appendChild(el('span', 'ko-verdict-sink-text', tf('sinkLine', { n: num(Math.round(depthN)) })));
        wrap.appendChild(sinkEl);
        if (interest > 0) {
          const intEl = el('div', 'ko-verdict-interest', tf('interestSink', { n: fmtInterest(interest) }));
          intEl.dataset.ko = 'verdict-interest';
          intEl.dataset.interest = String(interest);
          wrap.appendChild(intEl);
        }
        const treasureBucks = Number(v.treasureBucks || (v.result && v.result.treasureBucks)) || 0;
        if (treasureBucks > 0) {
          const trEl = el('div', 'ko-verdict-interest ko-verdict-treasure', tf('treasureLine', { n: fmtBucks(treasureBucks) }));
          trEl.dataset.ko = 'verdict-treasure';
          trEl.dataset.bucks = String(treasureBucks);
          wrap.appendChild(trEl);
        }
        const perfectBucks = Number(v.perfectBucks || (v.result && v.result.perfectBucks)) || 0;
        if (perfectBucks > 0) {
          const pfEl = el('div', 'ko-verdict-interest ko-verdict-perfect', tf('perfectLine', { n: fmtBucks(perfectBucks) }));
          pfEl.dataset.ko = 'verdict-perfect';
          pfEl.dataset.bucks = String(perfectBucks);
          wrap.appendChild(pfEl);
        }
        if (v.promptText) wrap.appendChild(el('p', 'ko-soft ko-verdict-prompt', v.promptText));
        const vLevel = levelNote || levelNoteFor(v.result);
        if (vLevel) {
          const ln = el('p', 'ko-verdict-note ko-levelup', vLevel);
          ln.dataset.ko = 'verdict-level';
          wrap.appendChild(ln);
        }
        const vBallast = ballastNote || ballastNoteFor(v.result);
        if (vBallast) {
          const bn = el('p', 'ko-verdict-note ko-ballast-note', vBallast);
          bn.dataset.ko = 'ballast-note';
          wrap.appendChild(bn);
        }
        if (v.result && v.result.shieldBlocked === true) {
          const sn = el('p', 'ko-verdict-note ko-shield-note', t('shieldBlocked'));
          sn.dataset.ko = 'shield-note';
          wrap.appendChild(sn);
        }
        const evBanner = lastEvent ? eventBanner(lastEvent) : null;
        if (evBanner) wrap.appendChild(evBanner);
        appendResultNotes(wrap, resultNotesFor(v.result));
        return wrap;
      }
      const sc = v.soClose || (v.promptId ? soCloseFor(v.result, v.promptId, v.typed || '', v.timedOut === true, v.promptText || '') : null);
      wrap.dataset.soClose = sc ? 'true' : 'false';
      if (sc) wrap.classList.add('ko-so-close-card');
      wrap.appendChild(el('div', 'ko-verdict-tag', v.timedOut ? t('timeUp') : t('passed')));
      wrap.appendChild(el('h3', 'ko-title ko-verdict-title ko-so-close-pop', sc ? t('soCloseTitle') : t('noCatch')));
      wrap.appendChild(el('p', 'ko-verdict-note', t('noCatchNote')));
      if (sc) {
        const box = el('div', 'ko-so-close ko-so-close-pop');
        box.dataset.ko = 'so-close';
        box.dataset.short = String(sc.short);
        box.dataset.record = String(sc.record);
        box.dataset.depth = String(sc.depth);
        const rl = el('p', 'ko-so-close-record', tf('soCloseRecord', { n: num(sc.short) }));
        rl.dataset.ko = 'so-close-record';
        rl.dataset.short = String(sc.short);
        rl.dataset.record = String(sc.record);
        rl.dataset.depth = String(sc.depth);
        box.appendChild(rl);
        if (sc.pattern) {
          const ll = el('p', 'ko-so-close-letters', tf('soCloseLetters', { n: num(sc.missing), pattern: sc.pattern }));
          ll.dataset.ko = 'so-close-letters';
          ll.dataset.missing = String(sc.missing);
          ll.dataset.pattern = sc.pattern;
          box.appendChild(ll);
          const pe = el('div', 'ko-so-close-pattern', sc.pattern);
          pe.dataset.ko = 'so-close-pattern';
          pe.dataset.pattern = sc.pattern;
          pe.dataset.missing = String(sc.missing);
          pe.dataset.wrong = String(sc.wrong || 0);
          pe.dataset.answerLength = String(sc.answerLength || 0);
          box.appendChild(pe);
        }
        if (sc.near) {
          const nt = sc.near.kind === 'streak'
            ? tf('soCloseNearStreak', { n: num(sc.near.n), goal: num(sc.near.goal) })
            : tf('soCloseNearMission', { n: num(sc.near.n), mission: sc.near.name || '' });
          const ne = el('p', 'ko-so-close-near', nt);
          ne.dataset.ko = 'so-close-near';
          ne.dataset.kind = sc.near.kind;
          ne.dataset.n = String(sc.near.n);
          ne.dataset.goal = String(sc.near.goal);
          if (sc.near.id) ne.dataset.mission = sc.near.id;
          box.appendChild(ne);
        }
        wrap.appendChild(box);
        const again = button(t('soCloseAgain'), 'so-close-again', 'ko-primary ko-so-close-again', () => { stopVerdict(); advanceVerdict(); });
        again.dataset.finished = v.finished ? 'true' : 'false';
        wrap.appendChild(again);
        const hint = el('p', 'ko-soft ko-so-close-hint', t('soCloseHint'));
        hint.dataset.ko = 'so-close-hint';
        wrap.appendChild(hint);
      }
      if (free) {
        const drop = el('p', 'ko-verdict-air', tf('airDrop', { n: num(air) }));
        drop.dataset.ko = 'verdict-air';
        wrap.appendChild(drop);
        if (air <= 0) wrap.appendChild(el('p', 'ko-verdict-out', t('outOfAir')));
      }
      if (v.promptText) wrap.appendChild(el('p', 'ko-soft', v.promptText));
      const evBanner = lastEvent ? eventBanner(lastEvent) : null;
      if (evBanner) wrap.appendChild(evBanner);
      const vBallast = ballastNote || ballastNoteFor(v.result);
      if (vBallast) {
        const bn = el('p', 'ko-verdict-note ko-ballast-note', vBallast);
        bn.dataset.ko = 'ballast-note';
        wrap.appendChild(bn);
      }
      if (v.result && v.result.shieldBlocked === true) {
        const sn = el('p', 'ko-verdict-note ko-shield-note', t('shieldBlocked'));
        sn.dataset.ko = 'shield-note';
        sn.dataset.blocked = 'true';
        wrap.appendChild(sn);
      }
      appendResultNotes(wrap, resultNotesFor(v.result));
      return wrap;
    }
    function endView(st) {
      const wrap = el('div', 'ko-card ko-end');
      wrap.dataset.ko = 'end';
      const c = closing || {};
      const depth = Number(c.bestDepth != null ? c.bestDepth : (free ? freeDepth : Math.max(runDepth, st ? st.depth || 0 : 0))) || 0;
      wrap.appendChild(el('h3', 'ko-title', free ? t('summaryPractice') : t('summaryTitle')));
      const rows = summaryRows(st);
      const totalDepth = rows.reduce((a, r) => a + (Number(r.depth) || 0), 0);
      const cap = el('div', 'ko-summary-caption', t('summaryDeepest'));
      cap.dataset.ko = 'summary-deepest-label';
      wrap.appendChild(cap);
      const big = el('div', 'ko-summary-depth', num(depth) + ' m');
      big.dataset.ko = 'summary-depth';
      wrap.appendChild(big);
      const totalEl = el('div', 'ko-summary-total', tf('summaryTotal', { n: num(totalDepth) }));
      totalEl.dataset.ko = 'summary-total';
      wrap.appendChild(totalEl);
      const pips = el('div', 'ko-summary-progress');
      pips.dataset.ko = 'summary-progress';
      for (let i = 0; i < rows.length; i += 1) pips.appendChild(el('i', 'ko-pip ko-on'));
      pips.appendChild(el('span', 'ko-summary-progress-text', tf('promptOf', { a: num(rows.length), b: num(rows.length) })));
      wrap.appendChild(pips);
      const rewards = el('div', 'ko-rewards');
      rewards.dataset.ko = 'rewards';
      if (free) rewards.appendChild(el('span', 'ko-soft', t('unlimited')));
      else {
        const kp = runAnswers.reduce((a, x) => a + (Number(x.kp) || 0), 0);
        rewards.appendChild(el('span', 'ko-reward', '+' + num(c.totalXp || 0) + ' ' + t('xp')));
        rewards.appendChild(el('span', 'ko-reward', '+' + num(kp) + ' ' + t('kp')));
        rewards.appendChild(el('span', 'ko-reward', '+' + num(c.gems || 0) + ' ' + t('gems')));
        rewards.appendChild(el('span', 'ko-reward ko-reward-bucks', '+' + fmtBucks(c.bucks || 0) + ' ' + t('bucks')));
        if ((c.bucksBase || 0) > 0 || (c.bucksInterest || 0) > 0 || (c.treasureBucks || 0) > 0 || (c.perfectBucks || 0) > 0) {
          let note = t('bucksBase') + ': ' + fmtBucks(c.bucksBase || 0) + ' · ' + t('bucksInterest') + ': ' + fmtBucks(c.bucksInterest || 0);
          if ((c.treasureBucks || 0) > 0) note += ' · ' + tf('treasureLine', { n: fmtBucks(c.treasureBucks || 0) });
          if ((c.perfectBucks || 0) > 0) note += ' · ' + tf('perfectLine', { n: fmtBucks(c.perfectBucks || 0) });
          rewards.appendChild(el('span', 'ko-reward-note', note));
        }
      }
      wrap.appendChild(rewards);
      if (!free) for (const note of packSummaryNotes(st, c)) {
        const line = el('p', 'ko-end-pack-note', note.text);
        line.dataset.ko = note.ko;
        if (note.dataset) for (const k of Object.keys(note.dataset)) line.dataset[k] = String(note.dataset[k]);
        wrap.appendChild(line);
      }
      if (!free) wrap.appendChild(divePackPanel(st, null, true));
      if (!free) {
        const recBroken = c.recordBroken === true;
        const recordNow = Number(c.recordNow || (st && st.record && st.record.best) || depth) || 0;
        const recLine = el('p', recBroken ? 'ko-record-line ko-record-pop' : 'ko-soft ko-record-line', recBroken ? tf('recordBrokenLine', { n: num(recordNow) }) : tf('entryToday', { today: num((st && st.record && st.record.today) || depth), best: num((st && st.record && st.record.best) || 0) }));
        recLine.dataset.ko = 'end-record';
        recLine.dataset.record = String(recordNow);
        recLine.dataset.broken = recBroken ? 'true' : 'false';
        wrap.appendChild(recLine);
        const msBucks = runAnswers.reduce((a, x) => a + (Number(x.milestoneBucks) || 0), 0);
        const msKp = runAnswers.reduce((a, x) => a + (Number(x.milestoneKp) || 0), 0);
        if (msBucks > 0 || msKp > 0) {
          const mline = el('p', 'ko-soft ko-end-milestones', tf('endMilestones', { bucks: fmtBucks(msBucks), kp: num(msKp) }));
          mline.dataset.ko = 'end-milestones';
          mline.dataset.bucks = String(msBucks);
          mline.dataset.kp = String(msKp);
          wrap.appendChild(mline);
        }
        const dropCount = runAnswers.reduce((a, x) => a + (x.loot ? 1 : 0), 0);
        if (dropCount > 0) {
          const dline = el('p', 'ko-soft ko-end-loot', tf('endLoot', { n: num(dropCount) }));
          dline.dataset.ko = 'end-loot';
          dline.dataset.count = String(dropCount);
          wrap.appendChild(dline);
        }
        const cbNext = c.comebackNext || null;
        if (cbNext && Number(cbNext.pct) > 0) {
          const cbline = el('p', 'ko-comeback-note', tf('comebackLine', { pct: num(Math.round((Number(cbNext.pct) || 0) * 100)), mins: num(Math.max(1, Math.round((Number(cbNext.until || 0) - Date.now()) / 60000))) }));
          cbline.dataset.ko = 'end-comeback';
          cbline.dataset.active = 'true';
          wrap.appendChild(cbline);
        } else {
          const gap = Number(st && st.record && st.record.gap) || 0;
          if (gap > 0) {
            const gapline = el('p', 'ko-soft ko-comeback-gap', tf('recordGap', { n: num(gap) }));
            gapline.dataset.ko = 'end-record-gap';
            wrap.appendChild(gapline);
          }
        }
        const endMissions = missionBox(st);
        if (endMissions) wrap.appendChild(endMissions);
      }
      if (!free && (c.dailyBonus || Number(c.bonusBucks) > 0)) {
        const bonus = el('p', 'ko-daily-bonus ko-daily-bonus-end', tf('dailyBonusLine', { n: fmtBucks(c.bonusBucks || 0) }));
        bonus.dataset.ko = 'daily-bonus';
        bonus.dataset.bonus = String(Number(c.bonusBucks) || 0);
        wrap.appendChild(bonus);
      }
      const evBanner = lastEvent ? eventBanner(lastEvent) : null;
      if (evBanner) wrap.appendChild(evBanner);
      if (!free && Array.isArray(c.achievements) && c.achievements.length) {
        const names = c.achievements.map((id) => {
          const a = (KO.ACHIEVEMENTS || []).find((x) => x.id === id);
          return a ? locName(a) : id;
        });
        const achLine = el('p', 'ko-ach-line', t('achievementsTitle') + ': ' + names.join(' · '));
        achLine.dataset.ko = 'achievements-unlocked';
        wrap.appendChild(achLine);
      }
      if (levelNote) wrap.appendChild(el('p', 'ko-levelup', levelNote));
      if (ballastNote) {
        const bn = el('p', 'ko-ballast-note', ballastNote);
        bn.dataset.ko = 'ballast-note';
        wrap.appendChild(bn);
      }
      if (c.crit || runAnswers.some((a) => a.crit)) wrap.appendChild(el('p', 'ko-crit-note', t('crit') + ' · ' + t('critNote')));
      const bestCombo = runAnswers.reduce((m, a) => Math.max(m, Number(a.combo) || 0), 0);
      if (bestCombo >= 2) {
        const ce = el('p', 'ko-combo-note', 'COMBO ×' + num(Math.min(1.5, 1 + 0.1 * (bestCombo - 1))) + ' · ' + num(bestCombo));
        ce.dataset.ko = 'end-combo';
        wrap.appendChild(ce);
      }
      if (Number(st.daily && st.daily.count) > 0) {
        const de = el('p', 'ko-daily-end', t('dailyTitle') + ': ' + num(st.daily.count));
        de.dataset.ko = 'end-daily';
        wrap.appendChild(de);
      }
      const endNotes = [];
      for (const ans of runAnswers) {
        if (Number(ans.speedBucks) > 0) endNotes.push(tf('speedFast', { n: fmtBucks(ans.speedBucks) }));
        if (ans.oceanic === true) endNotes.push(t('oceanicLabel'));
        if (ans.pearly === true) endNotes.push(t('pearlyLabel'));
      }
      if (endNotes.length) {
        const en = el('p', 'ko-result-notes', endNotes.join(' · '));
        en.dataset.ko = 'end-notes';
        wrap.appendChild(en);
      }
      const list = el('div', 'ko-summary-list');
      let rowNo = 0;
      for (const row of rows) {
        rowNo += 1;
        const r = el('div', 'ko-summary-row');
        r.dataset.ko = 'summary-row';
        r.dataset.prompt = row.promptId;
        r.dataset.rarity = row.rarity || '';
        r.appendChild(el('span', 'ko-summary-no', String(rowNo)));
        const p = el('span', 'ko-summary-prompt', String(row.promptText).toUpperCase());
        const a = el('span', 'ko-summary-answer', row.answerText);
        const d = el('b', 'ko-summary-meta', num(row.depth) + ' m');
        const chip = el('i', 'ko-chip ko-r-' + (row.rarity || 'common'), rarityName(row.rarity || 'common'));
        chip.dataset.ko = 'summary-rarity';
        chip.dataset.rarity = row.rarity || 'common';
        r.appendChild(p); r.appendChild(el('span', 'ko-summary-arrow', '→')); r.appendChild(a); r.appendChild(chip); r.appendChild(d);
        if (row.crit) r.appendChild(el('span', 'ko-summary-crit', t('critBadge')));
        list.appendChild(r);
      }
      wrap.appendChild(list);
      const btns = el('div', 'ko-end-buttons');
      if (!free && st && st.deeperAvailable === true && st.divePack2 && st.divePack2.deeper) {
        const dp = st.divePack2.deeper;
        const extra = Number(dp.extra) || 0;
        const step = Number(dp.step) || 10;
        const n = Math.max(1, Math.min(step, (Number(dp.max) || 20) - extra));
        const deeperBtn = button(tf('pack2DeeperBtn', { n: num(n) }), 'go-deeper', 'ko-primary', () => {
          const r = divePackAction('goDeeper', [], (x) => tf('pack2DeeperNote', { n: num(Number(x.extra) || 0), b: fmtBucks(Number(KO.DEEPER_BUCKS) || 10) }));
          if (r && r.ok === true) startDay();
        });
        deeperBtn.dataset.extra = String(extra);
        btns.appendChild(deeperBtn);
      }
      btns.appendChild(button(t('playAgain'), 'play-again', 'ko-primary', () => { if (free) startFree(); else startDay(); }));
      btns.appendChild(button(t('share'), 'share', '', () => shareSummary(st, depth)));
      btns.appendChild(button(t('report'), 'report', '', () => reportSummary(st, depth)));
      wrap.appendChild(btns);
      return wrap;
    }
    function shopActiveSection(st) {
      const wrap = el('div', 'ko-shop-active');
      wrap.dataset.ko = 'shop-active';
      wrap.appendChild(el('h4', 'ko-reqs-title', t('shopActive')));
      const vouchers = Array.isArray(st.vouchers) ? st.vouchers : [];
      const jokers = Array.isArray(st.jokers) ? st.jokers : [];
      const prices = st.shopPrices || { sell: KO.SELL_PRICE || 2.5, maxJokers: KO.MAX_JOKERS || 4 };
      if (!vouchers.length && !jokers.length) {
        wrap.appendChild(el('p', 'ko-soft ko-shop-empty', t('shopNoActive')));
        return wrap;
      }
      const opts = shopOptsFrom(st);
      if (vouchers.length) {
        const group = el('div', 'ko-shop-owned-group');
        group.appendChild(el('span', 'ko-shop-group-label', t('shopVouchers') + ' · ' + tf('shopVouchersCount', { a: num(vouchers.length) })));
        for (const id of vouchers) {
          const row = el('div', 'ko-shop-owned-row');
          row.dataset.ko = 'owned-voucher';
          row.dataset.id = id;
          row.appendChild(el('b', 'ko-shop-owned-name', KO.shopItemName('voucher', id, short())));
          row.appendChild(el('span', 'ko-shop-owned-desc', KO.shopItemDesc('voucher', id, opts)));
          group.appendChild(row);
        }
        wrap.appendChild(group);
      }
      if (jokers.length) {
        const group = el('div', 'ko-shop-owned-group');
        group.appendChild(el('span', 'ko-shop-group-label', t('shopJokers') + ' · ' + tf('shopJokersCount', { a: num(jokers.length), b: num(prices.maxJokers || 4) })));
        for (const id of jokers) {
          const row = el('div', 'ko-shop-owned-row ko-shop-owned-joker');
          row.dataset.ko = 'owned-joker';
          row.dataset.id = id;
          const text = el('div', 'ko-shop-owned-text');
          const ownedHead = el('span', 'ko-shop-owned-head');
          ownedHead.appendChild(el('b', 'ko-shop-owned-name', KO.shopItemName('joker', id, short())));
          const ownedRar = KO.jokerRarityOf ? KO.jokerRarityOf(KO.JOKER_BY_ID[id]) : 'common';
          const ownedRtag = el('span', 'ko-shop-rarity', jokerRarityName(ownedRar));
          ownedRtag.dataset.ko = 'owned-rarity';
          ownedRtag.dataset.rarity = ownedRar;
          ownedHead.appendChild(ownedRtag);
          const ownedLv = Math.max(1, Math.min(5, Number((st.jokerLevels || {})[id]) || 1));
          const ownedLtag = el('span', 'ko-shop-level', tf('jokerLevel', { n: num(ownedLv) }));
          ownedLtag.dataset.ko = 'owned-level';
          ownedLtag.dataset.level = String(ownedLv);
          ownedHead.appendChild(ownedLtag);
          row.appendChild(ownedHead);
          text.appendChild(el('span', 'ko-shop-owned-desc', KO.shopItemDesc('joker', id, opts)));
          row.appendChild(text);
          const sell = button(tf('shopSell', { n: fmtBucks(prices.sell || 2.5) }), 'shop-sell', '', () => act('sellJoker', id));
          sell.dataset.id = id;
          sell.setAttribute('aria-label', tf('shopSellAria', { name: KO.shopItemName('joker', id, short()), n: fmtBucks(prices.sell || 2.5) }));
          row.appendChild(sell);
          group.appendChild(row);
        }
        wrap.appendChild(group);
      }
      return wrap;
    }
    const jokerRarityName = (key) => {
      if (key === 'uncommon') return t('rarityUncommon');
      if (key === 'rare') return t('rarityRare');
      if (key === 'legendary') return t('rarityLegendary');
      return t('rarityCommon');
    };
    function shopView(st) {
      const wrap = el('div', 'ko-card ko-shop-panel');
      wrap.dataset.ko = 'shop';
      wrap.dataset.milestone = String(st.shopMilestone || shopMilestoneOpen || 0);
      wrap.dataset.unlocked = st.shopUnlocked ? 'true' : 'false';
      const head = el('div', 'ko-shop-head');
      head.appendChild(el('h3', 'ko-title', t('shopKrillionTitle')));
      head.appendChild(el('p', 'ko-sub', t('shopTagline')));
      wrap.appendChild(head);
      if (!st.shopUnlocked) {
        const locked = el('p', 'ko-shop-locked', t('shopLocked'));
        locked.dataset.ko = 'shop-locked';
        wrap.appendChild(locked);
        wrap.appendChild(button(t('close'), 'shop-close', '', () => { mode = 'entry'; current = null; paint(); }));
        return wrap;
      }
      const prices = st.shopPrices || { voucher: KO.SHOP_PRICE || 5, joker: KO.SHOP_PRICE || 5, sell: KO.SELL_PRICE || 2.5, maxJokers: KO.MAX_JOKERS || 4 };
      const wallet = el('div', 'ko-shop-wallet');
      wallet.dataset.ko = 'shop-wallet';
      wallet.appendChild(el('b', 'ko-shop-bucks', t('bucks') + ': ' + fmtBucks(st.bucks || 0)));
      wallet.appendChild(el('span', 'ko-shop-count', tf('shopJokersCount', { a: num((st.jokers || []).length), b: num(prices.maxJokers || 4) })));
      wallet.appendChild(el('span', 'ko-shop-count', tf('shopVouchersCount', { a: num((st.vouchers || []).length) })));
      wrap.appendChild(wallet);
      if (st.shopMilestone) {
        const step = el('p', 'ko-soft ko-shop-step', tf('shopStep', { n: num(st.shopMilestone) }));
        step.dataset.ko = 'shop-step';
        if (st.mode === 'balatro') {
          const ante = Math.max(1, Math.min(8, Math.ceil(Number(st.shopMilestone) / 5)));
          const anteEl = el('span', 'ko-shop-ante', tf('anteShop', { n: ante }));
          anteEl.dataset.ko = 'shop-ante';
          anteEl.dataset.ante = String(ante);
          step.appendChild(document.createTextNode(' · '));
          step.appendChild(anteEl);
        }
        wrap.appendChild(step);
      }
      const offers = shopOffersCache || (st.shopOffers || []).map((o) => ({ kind: o.kind, id: o.id, name: o.name, desc: o.desc, price: o.price, basePrice: o.basePrice, rarity: o.rarity, level: o.level, levelMult: o.levelMult, daily: o.daily === true, dailyBase: Number(o.dailyBase) || 0 }));
      const grid = el('div', 'ko-shop-grid');
      grid.dataset.ko = 'shop-offers';
      if (!offers.length) grid.appendChild(el('p', 'ko-soft ko-shop-empty', t('shopNothing')));
      for (const offer of offers) {
        const state = shopOfferState(offer, st);
        const card = el('div', 'ko-shop-offer');
        card.dataset.ko = 'shop-offer';
        card.dataset.kind = offer.kind;
        card.dataset.id = offer.id;
        card.dataset.price = String(offer.price);
        card.dataset.owned = state.owned ? 'true' : 'false';
        card.dataset.buyable = state.buyable ? 'true' : 'false';
        card.dataset.reason = state.reason;
        card.dataset.daily = offer.daily ? 'true' : 'false';
        card.appendChild(el('span', 'ko-shop-tag', offer.kind === 'joker' ? t('shopJokerTag') : t('shopVoucherTag')));
        if (offer.daily) {
          const deal = el('span', 'ko-shop-daily', t('dailyDealBadge'));
          deal.dataset.ko = 'daily-offer';
          card.appendChild(deal);
        }
        if (offer.kind === 'joker') {
          const rar = offer.rarity || (KO.jokerRarityOf ? KO.jokerRarityOf(KO.JOKER_BY_ID[offer.id]) : 'common');
          const rtag = el('span', 'ko-shop-rarity', jokerRarityName(rar));
          rtag.dataset.ko = 'shop-rarity';
          rtag.dataset.rarity = rar;
          card.appendChild(rtag);
          const lv = Math.max(1, Math.min(5, Number(offer.level) || 1));
          const ltag = el('span', 'ko-shop-level', tf('jokerLevel', { n: num(lv) }));
          ltag.dataset.ko = 'shop-level';
          ltag.dataset.level = String(lv);
          card.appendChild(ltag);
        }
        card.appendChild(el('b', 'ko-shop-name', offer.name));
        card.appendChild(el('p', 'ko-shop-desc', offer.desc));
        const priceLine = el('span', 'ko-shop-price');
        if (offer.daily && Number(offer.dailyBase) > offer.price) {
          const was = el('s', 'ko-shop-was', tf('shopPrice', { n: fmtBucks(offer.dailyBase) }));
          was.dataset.ko = 'daily-was';
          priceLine.appendChild(was);
          priceLine.appendChild(document.createTextNode(' '));
        }
        priceLine.appendChild(document.createTextNode(tf('shopPrice', { n: fmtBucks(offer.price) })));
        card.appendChild(priceLine);
        if (state.owned) {
          const owned = button(t('shopOwned'), 'shop-buy', '', null);
          owned.disabled = true;
          owned.dataset.id = offer.id;
          owned.dataset.buyable = 'false';
          card.appendChild(owned);
        } else if (state.full) {
          const full = el('span', 'ko-shop-full ko-soft', t('shopFull'));
          full.dataset.ko = 'shop-full';
          card.appendChild(full);
        } else if (state.poor) {
          const poor = button(t('shopPoor'), 'shop-buy', '', null);
          poor.disabled = true;
          poor.dataset.id = offer.id;
          poor.dataset.buyable = 'false';
          card.appendChild(poor);
        } else {
          const buy = button(t('shopBuy') + ' · ' + fmtBucks(offer.price), 'shop-buy', 'ko-primary', () => act(offer.kind === 'joker' ? 'buyJoker' : 'buyVoucher', offer.id));
          buy.dataset.id = offer.id;
          buy.dataset.buyable = 'true';
          card.appendChild(buy);
        }
        grid.appendChild(card);
      }
      wrap.appendChild(grid);
      wrap.appendChild(shopActiveSection(st));
      const actions = el('div', 'ko-shop-actions');
      const rerollCost = Number.isFinite(Number(prices.reroll)) ? Number(prices.reroll) : (KO.rerollCost ? KO.rerollCost(st) : 5);
      const rerollPoor = (Number(st.bucks) || 0) + 1e-9 < rerollCost;
      const rerollBtn = button(tf('shopReroll', { n: fmtBucks(rerollCost) }), 'shop-reroll', '', () => act('rerollShop'));
      rerollBtn.disabled = rerollPoor;
      rerollBtn.dataset.cost = String(rerollCost);
      rerollBtn.dataset.rerolls = String(Number(prices.rerolls) || 0);
      if (rerollPoor) { rerollBtn.title = t('shopRerollPoor'); rerollBtn.setAttribute('aria-label', t('shopRerollPoor')); }
      actions.appendChild(rerollBtn);
      if (rerollPoor) {
        const poorNote = el('span', 'ko-soft ko-shop-reroll-poor', t('shopRerollPoor'));
        poorNote.dataset.ko = 'shop-reroll-poor';
        actions.appendChild(poorNote);
      }
      actions.appendChild(button(t('collection'), 'open-collection', '', () => { collectionOpen = true; paint(); }));
      actions.appendChild(button(t('shopContinue'), 'shop-continue', 'ko-primary', () => act('continueShop')));
      wrap.appendChild(actions);
      const rerollCount = el('p', 'ko-soft ko-shop-rerolls', tf('shopRerollCount', { n: num(Number(prices.rerolls) || 0) }));
      rerollCount.dataset.ko = 'shop-rerolls';
      rerollCount.dataset.rerolls = String(Number(prices.rerolls) || 0);
      wrap.appendChild(rerollCount);
      return wrap;
    }
    function panelShieldChip(st) {
      const on = free ? true : !!(st && st.shield === true);
      if (!on) return null;
      const chip = el('span', 'ko-chipbox ko-shield-chip ko-panel-shield');
      chip.dataset.ko = 'shield-panel';
      chip.textContent = t('shieldLabel');
      chip.title = t('shieldDesc');
      chip.setAttribute('aria-label', t('shieldLabel') + ' — ' + t('shieldDesc'));
      return chip;
    }
    function renderDrawer(st) {
      if (!drawerEl) return;
      if (!drawerOpen) { drawerEl.hidden = true; drawerEl.textContent = ''; return; }
      const prevScroll = drawerEl.scrollTop;
      drawerEl.hidden = false;
      drawerEl.textContent = '';
      const head = el('div', 'ko-drawer-head');
      head.appendChild(el('h3', 'ko-title', t('title')));
      head.appendChild(button(t('collection'), 'open-collection', '', () => { drawerOpen = false; collectionOpen = true; paint(); }));
      const close = button('×', 'drawer-close', 'ko-icon-btn', () => { drawerOpen = false; paint(); });
      close.setAttribute('aria-label', t('close'));
      head.appendChild(close);
      drawerEl.appendChild(head);
      const idRow = el('div', 'ko-krill-row');
      const av = el('div', 'ko-avatar-wrap');
      paintKrill(av, 4, st.skins.equipped, (st.accessories && st.accessories.equipped) || 'none');
      idRow.appendChild(av);
      const idText = el('div', 'ko-krill-text');
      idText.appendChild(el('b', 'ko-level-name', tf('levelTag', { n: num(st.level) })));
      idText.appendChild(el('span', 'ko-soft', t('gems') + ': ' + num(st.gems) + ' · ' + t('bucks') + ': ' + fmtBucks(st.bucks || 0) + ' · ' + t('kp') + ': ' + num(st.kp)));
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
      if (st.interestUnlocked && st.interestActive === true) {
        const il = el('span', 'ko-interest-line', st.asleep === true ? t('interestPaused') : interestLineText(st));
        il.dataset.ko = 'interest-line';
        lv.appendChild(il);
      }
      if (st.asleep === true) {
        const sl = el('span', 'ko-interest-line ko-sleep-state', t('sleeping'));
        sl.dataset.ko = 'sleep-state';
        lv.appendChild(sl);
      }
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
      if (free && (mode === 'ask' || mode === 'sink' || mode === 'verdict')) shelfRow.appendChild(button(t('endPractice'), 'end-practice', '', () => { stopClock(); stopSink(); stopVerdict(); verdict = null; closing = { bestDepth: freeDepth }; sink = null; current = null; mode = 'end'; clockStarted = false; drawerOpen = false; paint(); }));
      shelf.appendChild(shelfRow);
      drawerEl.appendChild(shelf);
      if ((Array.isArray(st.vouchers) && st.vouchers.length) || (Array.isArray(st.jokers) && st.jokers.length)) {
        drawerEl.appendChild(shopActiveSection(st));
      }
      if (!st.shopUnlocked) {
        const lock = el('p', 'ko-soft ko-shop-lock', t('shopLocked'));
        lock.dataset.ko = 'shop-locked';
        drawerEl.appendChild(lock);
      }

      const accShop = el('div', 'ko-shop ko-cosmetic-shop');
      accShop.dataset.ko = 'accessory-shop';
      accShop.appendChild(el('h4', 'ko-reqs-title', t('accessoriesTitle')));
      const accGrid = el('div', 'ko-skins');
      const accState = st.accessories || { owned: [], equipped: 'none' };
      for (const item of (KO.ACCESSORIES || [])) {
        const owned = accState.owned.indexOf(item.id) >= 0;
        const worn = accState.equipped === item.id;
        const card = el('div', 'ko-skin-card');
        card.dataset.ko = 'accessory';
        card.dataset.accessory = item.id;
        card.dataset.owned = owned ? 'true' : 'false';
        card.dataset.worn = worn ? 'true' : 'false';
        const face = el('div', 'ko-skin-face');
        face.dataset.accessory = item.id;
        paintKrill(face, 2, st.skins.equipped, item.id);
        card.appendChild(face);
        card.appendChild(el('div', 'ko-skin-name', item.name[short()] || item.name.en));
        if (worn) card.appendChild(el('span', 'ko-skin-state', t('equipped')));
        else if (owned) {
          const wear = button(t('wear'), 'wear-accessory', '', () => act('equipAccessory', item.id));
          wear.dataset.accessory = item.id;
          card.appendChild(wear);
        } else if ((st.bucks || 0) >= item.price) {
          const buy = button(t('buy') + ' · ' + num(item.price), 'buy-accessory', 'ko-primary', () => act('buyAccessory', item.id));
          buy.dataset.accessory = item.id;
          card.appendChild(buy);
        } else {
          card.appendChild(el('span', 'ko-skin-state ko-soft', num(item.price) + ' · ' + t('cantBucks')));
        }
        accGrid.appendChild(card);
      }
      accShop.appendChild(accGrid);
      drawerEl.appendChild(accShop);

      const trailShop = el('div', 'ko-shop ko-cosmetic-shop');
      trailShop.dataset.ko = 'trail-shop';
      trailShop.appendChild(el('h4', 'ko-reqs-title', t('trailsTitle')));
      const trailGrid = el('div', 'ko-skins');
      const trailState = st.trails || { owned: [], equipped: 'none' };
      for (const item of (KO.TRAILS || [])) {
        const owned = trailState.owned.indexOf(item.id) >= 0;
        const worn = trailState.equipped === item.id;
        const card = el('div', 'ko-skin-card');
        card.dataset.ko = 'trail';
        card.dataset.trail = item.id;
        card.dataset.owned = owned ? 'true' : 'false';
        card.dataset.worn = worn ? 'true' : 'false';
        const face = el('div', 'ko-skin-face ko-trail-face');
        face.dataset.trail = item.id;
        card.appendChild(face);
        card.appendChild(el('div', 'ko-skin-name', item.name[short()] || item.name.en));
        if (worn) card.appendChild(el('span', 'ko-skin-state', t('equipped')));
        else if (owned) {
          const wear = button(t('wear'), 'wear-trail', '', () => act('equipTrail', item.id));
          wear.dataset.trail = item.id;
          card.appendChild(wear);
        } else if (item.bugdex && (Number(st.bugdex) || 0) < item.bugdex) {
          card.dataset.locked = 'true';
          card.appendChild(el('span', 'ko-skin-state ko-soft ko-bugdex-lock', tf('lockBugdex', { n: item.bugdex })));
        } else if ((st.bucks || 0) >= item.price) {
          const buy = button(t('buy') + ' · ' + num(item.price), 'buy-trail', 'ko-primary', () => act('buyTrail', item.id));
          buy.dataset.trail = item.id;
          card.appendChild(buy);
        } else {
          card.appendChild(el('span', 'ko-skin-state ko-soft', num(item.price) + ' · ' + t('cantBucks')));
        }
        trailGrid.appendChild(card);
      }
      trailShop.appendChild(trailGrid);
      drawerEl.appendChild(trailShop);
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
        paintKrill(face, 3, skin.id, (st.accessories && st.accessories.equipped) || 'none');
        card.appendChild(face);
        card.appendChild(el('div', 'ko-skin-name', skinName(skin.id)));
        if (worn) card.appendChild(el('span', 'ko-skin-state', t('equipped')));
        else if (owned) {
          const wear = button(t('wear'), 'wear', '', () => act('equip', skin.id));
          wear.dataset.skin = skin.id;
          card.appendChild(wear);
        } else if (skin.bugdex && (Number(st.bugdex) || 0) < skin.bugdex) {
          card.dataset.locked = 'true';
          card.appendChild(el('span', 'ko-skin-state ko-soft ko-bugdex-lock', tf('lockBugdex', { n: skin.bugdex })));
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

      const ex = el('div', 'ko-exchange');
      ex.dataset.ko = 'exchange';
      ex.appendChild(el('h4', 'ko-reqs-title', t('exchange')));
      ex.appendChild(el('p', 'ko-exchange-rate', tf('exchangeRate', { b: fmtMoney(1) })));
      const exRow = el('div', 'ko-exchange-row');
      const bucksNow = Number(st.bucks) || 0;
      const canRun = hasActiveRun();
      const maxAmt = canRun ? Math.floor(bucksNow) : 0;
      const exChoices = [100, 500, 1000, 4000];
      for (const amt of exChoices) {
        const coins = Math.round(amt) / 100;
        const btn = button(tf('exchangeBtn', { a: fmtBucks(amt), b: fmtMoney(coins) }), 'exchange-btn', 'ko-exchange-btn', () => doExchange(amt));
        btn.dataset.amount = String(amt);
        btn.dataset.coins = String(coins);
        btn.disabled = !canRun || bucksNow < amt;
        exRow.appendChild(btn);
      }
      const maxCoins = Math.round(maxAmt) / 100;
      const maxBtn = button(tf('exchangeBtn', { a: t('exchangeMax'), b: fmtMoney(maxCoins) }), 'exchange-btn', 'ko-exchange-btn', () => { if (maxAmt >= 1) doExchange(maxAmt); });
      maxBtn.dataset.amount = 'max';
      maxBtn.dataset.maxAmount = String(maxAmt);
      maxBtn.dataset.coins = String(maxCoins);
      maxBtn.disabled = !canRun || maxAmt < 1;
      exRow.appendChild(maxBtn);
      ex.appendChild(exRow);
      if (!canRun) {
        const msg = el('p', 'ko-exchange-msg', t('exchangeNoRun'));
        msg.dataset.ko = 'exchange-msg';
        ex.appendChild(msg);
      } else if (maxAmt < 1) {
        const msg = el('p', 'ko-exchange-msg', t('exchangeNotEnough'));
        msg.dataset.ko = 'exchange-msg';
        ex.appendChild(msg);
      }
      drawerEl.appendChild(ex);

      const back = button(t('close'), 'drawer-close2', '', () => { drawerOpen = false; paint(); });
      drawerEl.appendChild(back);
      drawerEl.scrollTop = prevScroll;
    }
    function doExchange(amount) {
      const h = host();
      if (!h) return;
      try {
        if (typeof h.exchange !== 'function') { showToast(t('writeFail')); return; }
        const r = h.exchange(amount);
        if (r && r.ok === false) {
          if (r.reason === 'no run') showToast(t('exchangeNoRun'));
          else if (r.reason === 'not enough Krillibucks') showToast(t('exchangeNotEnough'));
          else showToast(t('writeFail'));
        } else if (r && r.ok === true) {
          try { if (root.BOApp && typeof root.BOApp.render === 'function') root.BOApp.render(); } catch (_) {}
        }
      } catch (_) { showToast(t('writeFail')); }
      paint();
    }
    function act(kind, itemId) {
      const h = host();
      if (!h) return;
      try {
        let r = null;
        if (kind === 'buy') r = h.buy(itemId);
        else if (kind === 'equip') r = h.equip(itemId);
        else if (kind === 'buyAccessory') r = h.buyAccessory(itemId);
        else if (kind === 'equipAccessory') r = h.equipAccessory(itemId);
        else if (kind === 'buyTrail') r = h.buyTrail(itemId);
        else if (kind === 'equipTrail') r = h.equipTrail(itemId);
        else if (kind === 'buyVoucher') r = typeof h.buyVoucher === 'function' ? h.buyVoucher(itemId) : null;
        else if (kind === 'buyJoker') r = typeof h.buyJoker === 'function' ? h.buyJoker(itemId) : null;
        else if (kind === 'sellJoker') r = typeof h.sellJoker === 'function' ? h.sellJoker(itemId) : null;
        else if (kind === 'continueShop') r = typeof h.continueShop === 'function' ? h.continueShop() : null;
        else if (kind === 'rerollShop') r = typeof h.rerollShop === 'function' ? h.rerollShop() : null;
        if (kind === 'rerollShop' && r && r.ok === true) {
          clearShopCache();
          const stR = statusNow();
          if (stR) ensureShopCache(stR);
          const nextCost = stR && stR.shopPrices && Number.isFinite(Number(stR.shopPrices.reroll)) ? Number(stR.shopPrices.reroll) : null;
          if (nextCost !== null) showToast(tf('shopRerollDone', { n: fmtBucks(nextCost) }));
          paint();
          return;
        }
        if (kind === 'continueShop' && r && r.ok === true) {
          clearShopCache();
          const st = statusNow();
          if (closing || !st || (st.answered || 0) >= (st.dayPrompts || 0) || st.remaining <= 0) {
            mode = closing ? 'end' : (st && st.remaining <= 0 ? 'end' : 'entry');
            current = null; clockStarted = false; stopClock(); paint();
            return;
          }
          nextDailyPrompt();
          return;
        }
        if (r && r.ok === false) {
          const reasonKey = {
            'no such skin': 'errSkin', 'you already own that krill': 'errOwned', 'not enough Ocean Gems': 'errGems', 'you have not bought that krill yet': 'errNotOwned',
            'no such accessory': 'errAccessory', 'you already own that accessory': 'errOwnedAccessory', 'not enough Krilli Bucks': 'errBucks', 'you have not bought that accessory yet': 'errNotOwnedAccessory',
            'no such trail': 'errTrail', 'you already own that trail': 'errOwnedTrail', 'you have not bought that trail yet': 'errNotOwnedTrail',
            'shop locked': 'errShopLocked', 'already owned': 'errShopOwned', 'no shop open': 'errShopNoOpen', 'not in this shop': 'errShopNotIn',
            'not enough Krillibucks': 'errShopPoor', 'jokers full': 'errShopFull', 'buy Respiration in order': 'errShopOrder',
            'no such voucher': 'errShopVoucher', 'no such joker': 'errShopJoker', 'you do not own that joker': 'errShopNotOwned', 'no shop today': 'errShopNoToday', 'not-enough-bucks': 'errShopPoor'
          }[r.reason];
          oops = reasonKey ? t(reasonKey) : t('writeFail');
          showToast(oops);
        }
      } catch (_) { oops = t('writeFail'); showToast(oops); }
      paint();
    }

    function collectionItemCard(kind, item, state, st, skinEq, accEq) {
      const owned = item.price === 0 || (Array.isArray(state.owned) && state.owned.indexOf(item.id) >= 0);
      const worn = state.equipped === item.id;
      const currency = kind === 'skin' ? 'gems' : 'bucks';
      const have = currency === 'gems' ? (Number(st.gems) || 0) : (Number(st.bucks) || 0);
      const card = el('div', 'ko-skin-card ko-collection-card');
      card.dataset.ko = 'collection-card';
      card.dataset.kind = kind;
      card.dataset.id = item.id;
      card.dataset.owned = owned ? 'true' : 'false';
      card.dataset.worn = worn ? 'true' : 'false';
      card.dataset.locked = owned ? 'false' : 'true';
      card.dataset.price = String(item.price || 0);
      card.dataset.currency = currency;
      const face = el('div', 'ko-skin-face ko-collection-face');
      if (kind === 'skin') paintKrill(face, 2, item.id, accEq);
      else if (kind === 'accessory') paintKrill(face, 2, skinEq, item.id);
      else {
        paintKrill(face, 2, skinEq, accEq);
        const sw = el('i', 'ko-trail-face ko-collection-trail-face');
        sw.dataset.trail = item.id;
        face.appendChild(sw);
      }
      card.appendChild(face);
      card.appendChild(el('div', 'ko-skin-name', locName(item)));
      const pv = button(t('collectionTryOn'), 'collection-preview-item', collectionPreview && collectionPreview.kind === kind && collectionPreview.id === item.id ? 'ko-filter-on' : '', () => { collectionPreview = { kind: kind, id: item.id }; paint(); });
      pv.dataset.kind = kind;
      pv.dataset.id = item.id;
      pv.setAttribute('aria-label', tf('collectionPreviewItem', { name: locName(item) }));
      card.appendChild(pv);
      if (worn) {
        const eq = el('span', 'ko-skin-state ko-collection-state', t('collectionEquipped'));
        eq.dataset.ko = 'collection-equipped';
        card.appendChild(eq);
      } else if (owned) {
        const eq = button(t('collectionEquip'), 'collection-equip', '', () => act(kind === 'skin' ? 'equip' : kind === 'accessory' ? 'equipAccessory' : 'equipTrail', item.id));
        eq.dataset.kind = kind;
        eq.dataset.id = item.id;
        card.appendChild(eq);
      } else {
        const price = el('span', 'ko-skin-price', num(item.price || 0));
        price.dataset.ko = 'collection-price';
        card.appendChild(price);
        if (have >= (Number(item.price) || 0)) {
          const buy = button(tf('collectionBuy', { n: num(item.price || 0) }), 'collection-buy', 'ko-primary', () => act(kind === 'skin' ? 'buy' : kind === 'accessory' ? 'buyAccessory' : 'buyTrail', item.id));
          buy.dataset.kind = kind;
          buy.dataset.id = item.id;
          card.appendChild(buy);
        } else {
          card.appendChild(el('span', 'ko-skin-state ko-soft', t(currency === 'gems' ? 'cant' : 'cantBucks')));
        }
      }
      return card;
    }

    function renderCollection(st) {
      if (!collectionEl) return;
      if (!collectionOpen) { collectionEl.hidden = true; collectionEl.textContent = ''; return; }
      const safe = st || {};
      const skinEq = (safe.skins && safe.skins.equipped) || 'krill';
      const accEq = (safe.accessories && safe.accessories.equipped) || 'none';
      const trailEq = (safe.trails && safe.trails.equipped) || 'none';
      let pvSkin = skinEq, pvAcc = accEq, pvTrail = trailEq, pvItem = null, pvKind = null;
      if (collectionPreview) {
        const k = collectionPreview.kind, id = collectionPreview.id;
        const list = k === 'skin' ? KO.SKINS : k === 'accessory' ? KO.ACCESSORIES : k === 'trail' ? KO.TRAILS : [];
        const hit = (list || []).find((x) => x.id === id);
        if (hit) {
          pvItem = hit; pvKind = k;
          if (k === 'skin') pvSkin = hit.id;
          else if (k === 'accessory') pvAcc = hit.id;
          else pvTrail = hit.id;
        }
      }
      collectionEl.hidden = false;
      collectionEl.textContent = '';
      const head = el('div', 'ko-collection-head');
      head.appendChild(el('h3', 'ko-title', t('collectionTitle')));
      { const sh = panelShieldChip(st); if (sh) head.appendChild(sh); }
      const close = button('×', 'collection-close', 'ko-icon-btn', () => { collectionOpen = false; collectionPreview = null; collectionFilter = 'all'; collectionOwnedOnly = false; collectionSort = 'catalog'; collectionSearch = ''; paint(); });
      close.setAttribute('aria-label', t('collectionClose'));
      head.appendChild(close);
      collectionEl.appendChild(head);
      const filters = el('div', 'ko-collection-filters');
      filters.dataset.ko = 'collection-filters';
      filters.appendChild(el('span', 'ko-collection-filter-label', t('collectionFilter')));
      for (const row of [['all', 'collectionFilterAll'], ['skins', 'collectionFilterSkins'], ['accessories', 'collectionFilterAccessories'], ['trails', 'collectionFilterTrails'], ['friends', 'collectionFilterFriends'], ['achievements', 'collectionFilterAchievements']]) {
        const b = button(t(row[1]), 'collection-filter', collectionFilter === row[0] ? 'ko-filter-on' : '', () => { collectionFilter = row[0]; paint(); });
        b.dataset.filter = row[0];
        b.setAttribute('aria-pressed', collectionFilter === row[0] ? 'true' : 'false');
        filters.appendChild(b);
      }
      const ownBtn = button(t('collectionOwnedOnly'), 'collection-owned-only', collectionOwnedOnly ? 'ko-filter-on' : '', () => { collectionOwnedOnly = !collectionOwnedOnly; paint(); });
      ownBtn.dataset.on = collectionOwnedOnly ? 'true' : 'false';
      ownBtn.setAttribute('aria-pressed', collectionOwnedOnly ? 'true' : 'false');
      filters.appendChild(ownBtn);
      collectionEl.appendChild(filters);
      const sorts = el('div', 'ko-collection-filters ko-collection-sorts');
      sorts.dataset.ko = 'collection-sorts';
      sorts.appendChild(el('span', 'ko-collection-filter-label', t('collectionSortLabel')));
      for (const row of [['catalog', 'collectionSortCatalog'], ['name', 'collectionSortName'], ['price', 'collectionSortPrice'], ['owned', 'collectionSortOwned']]) {
        const b = button(t(row[1]), 'collection-sort', collectionSort === row[0] ? 'ko-filter-on' : '', () => { collectionSort = row[0]; paint(); });
        b.dataset.sort = row[0];
        b.setAttribute('aria-pressed', collectionSort === row[0] ? 'true' : 'false');
        sorts.appendChild(b);
      }
      collectionEl.appendChild(sorts);
      const searchRow = el('div', 'ko-collection-filters ko-collection-search-row');
      searchRow.dataset.ko = 'collection-search-row';
      const searchInput = el('input', 'ko-collection-search');
      searchInput.type = 'search';
      searchInput.dataset.ko = 'collection-search';
      searchInput.placeholder = t('collectionSearch');
      searchInput.setAttribute('aria-label', t('collectionSearch'));
      searchInput.value = collectionSearch;
      searchInput.addEventListener('input', () => {
        collectionSearch = searchInput.value || '';
        const pos = searchInput.selectionStart;
        paint();
        const again = collectionEl && collectionEl.querySelector('[data-ko="collection-search"]');
        if (again) { try { again.focus(); if (pos !== null && pos !== undefined) again.setSelectionRange(pos, pos); } catch (_) {} }
      });
      searchRow.appendChild(searchInput);
      if (collectionSearch) {
        searchRow.appendChild(button(t('collectionSearchClear'), 'collection-search-clear', '', () => { collectionSearch = ''; paint(); }));
      }
      collectionEl.appendChild(searchRow);
      const body = el('div', 'ko-collection-body');
      const preview = el('div', 'ko-collection-preview');
      preview.dataset.ko = 'collection-preview';
      preview.dataset.previewKind = pvKind || '';
      preview.dataset.previewId = pvItem ? pvItem.id : '';
      const art = el('div', 'ko-collection-art');
      paintKrill(art, 5, pvSkin, pvAcc);
      if (pvTrail !== 'none') {
        const sw = el('i', 'ko-trail-face ko-collection-prev-trail');
        sw.dataset.trail = pvTrail;
        art.appendChild(sw);
      }
      preview.appendChild(art);
      const info = el('div', 'ko-collection-info');
      const frLine = friendsLine(safe.friends);
      if (frLine) info.appendChild(frLine);
      const wallet = el('span', 'ko-soft', t('gems') + ': ' + num(safe.gems || 0) + ' · ' + t('bucks') + ': ' + fmtBucks(safe.bucks || 0));
      wallet.dataset.ko = 'collection-wallet';
      info.appendChild(wallet);
      if (pvItem) {
        const pvLine = el('b', 'ko-collection-prev-label', tf('collectionPreviewing', { name: locName(pvItem) }));
        pvLine.dataset.ko = 'collection-preview-label';
        pvLine.dataset.previewKind = pvKind;
        pvLine.dataset.previewId = pvItem.id;
        info.appendChild(pvLine);
        info.appendChild(button(t('collectionResetPreview'), 'collection-preview-reset', '', () => { collectionPreview = null; paint(); }));
      }
      preview.appendChild(info);
      body.appendChild(preview);

      const searchQuery = collectionSearch.trim().toLowerCase();
      const sectionVisible = (key) => collectionFilter === 'all' || collectionFilter === key;
      const matchesSearch = (item) => {
        if (!searchQuery) return true;
        const hay = [locName(item), locDesc(item), locPassive(item), item && item.id].filter(Boolean).join(' ').toLowerCase();
        return hay.indexOf(searchQuery) >= 0;
      };
      let searchHits = false;
      const ownedIn = (list, stateObj) => (list || []).filter((it) => it.price === 0 || (stateObj && Array.isArray(stateObj.owned) && stateObj.owned.indexOf(it.id) >= 0)).length;
      const isOwned = (it, stateObj) => it.price === 0 || (stateObj && Array.isArray(stateObj.owned) && stateObj.owned.indexOf(it.id) >= 0);
      const sortItems = (list, stateObj) => {
        const arr = (list || []).slice();
        if (collectionSort === 'catalog') return arr;
        const loc = lang();
        const byName = (a, b) => String(locName(a)).localeCompare(String(locName(b)), loc === 'fr' ? 'fr' : loc === 'es' ? 'es' : 'en', { sensitivity: 'base' }) || String(a.id).localeCompare(String(b.id));
        if (collectionSort === 'name') return arr.sort(byName);
        if (collectionSort === 'price') return arr.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) || byName(a, b));
        if (collectionSort === 'owned') return arr.sort((a, b) => (isOwned(b, stateObj) ? 1 : 0) - (isOwned(a, stateObj) ? 1 : 0) || (Number(a.price) || 0) - (Number(b.price) || 0) || byName(a, b));
        return arr;
      };
      const nextLocked = (list, stateObj) => {
        const locked = (list || []).filter((it) => !isOwned(it, stateObj));
        if (!locked.length) return null;
        return locked.slice().sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) || String(a.id).localeCompare(String(b.id)))[0];
      };
      const addNext = (grid, text, kind) => {
        if (!text || collectionOwnedOnly || searchQuery) return;
        const hint = el('div', 'ko-collection-next', text);
        hint.dataset.ko = 'collection-next';
        hint.dataset.kind = kind;
        grid.parentNode.insertBefore(hint, grid);
      };
      const life = safe.lifetime || {};
      const rec = el('div', 'ko-collection-record');
      rec.dataset.ko = 'collection-record';
      const recBest = Math.round(Number(life.best) || 0);
      const recDives = Math.max(0, Math.floor(Number(life.dives) || 0));
      const recCorrect = Math.max(0, Math.floor(Number(life.correct) || 0));
      const recBosses = Math.max(0, Math.floor(Number(life.bosses) || 0));
      const recLevel = Math.max(1, Math.floor(Number(safe.level) || 1));
      const recStreak = Math.max(0, Math.floor(Number(safe.streak) || 0));
      rec.dataset.best = String(recBest); rec.dataset.dives = String(recDives); rec.dataset.correct = String(recCorrect);
      rec.dataset.bosses = String(recBosses); rec.dataset.level = String(recLevel); rec.dataset.streak = String(recStreak);
      rec.appendChild(el('b', 'ko-record-title', t('collectionRecord')));
      const recRow = (key, label, val) => {
        const s = el('span', 'ko-record-item', label + ': ' + val);
        s.dataset.ko = 'collection-record-item';
        s.dataset.key = key;
        rec.appendChild(s);
      };
      recRow('best', t('collectionRecordBest'), num(recBest) + 'm');
      recRow('dives', t('collectionRecordDives'), num(recDives));
      recRow('correct', t('collectionRecordCorrect'), num(recCorrect));
      recRow('bosses', t('collectionRecordBosses'), num(recBosses));
      recRow('level', t('collectionRecordLevel'), tf('levelTag', { n: num(recLevel) }));
      recRow('streak', t('collectionRecordStreak'), num(recStreak));
      recRow('pets', t('petHint'), tf('petCount', { n: num(Math.max(0, Math.floor(Number(safe.pets) || 0))) }));
      body.appendChild(rec);
      const diveN = (key) => Math.max(0, Math.floor(Number(life[key]) || 0));
      const statsBox = el('div', 'ko-collection-record ko-collection-stats');
      statsBox.dataset.ko = 'dive-stats';
      statsBox.dataset.rerolls = String(diveN('rerollsDone'));
      statsBox.dataset.bestReroll = String(diveN('bestRerollCost'));
      statsBox.dataset.freeRerolls = String(diveN('freeRerollsUsed'));
      statsBox.dataset.kpInterest = String(diveN('kpInterest'));
      statsBox.dataset.payoutsNormal = String(diveN('interestNormal'));
      statsBox.dataset.payoutsCritical = String(diveN('interestCritical'));
      statsBox.dataset.payoutsSuper = String(diveN('interestSuperCritical'));
      statsBox.dataset.powerups = String(diveN('powerupsUsed'));
      statsBox.appendChild(el('b', 'ko-record-title', t('collectionStats')));
      const statRow = (key, label, val) => {
        const s = el('span', 'ko-record-item', label + ': ' + val);
        s.dataset.ko = 'dive-stat-item';
        s.dataset.key = key;
        statsBox.appendChild(s);
      };
      statRow('rerolls', t('diveRerolls'), num(diveN('rerollsDone')));
      statRow('best-reroll', t('diveBestReroll'), '$' + num(diveN('bestRerollCost')));
      statRow('free-rerolls', t('diveFreeRerolls'), num(diveN('freeRerollsUsed')));
      statRow('highest-interest-cap', t('diveHighestCap'), t('diveNoCap'));
      statRow('interest-kp', t('diveInterestKp'), num(diveN('kpInterest')));
      statRow('runes', t('diveRunes'), num(diveN('powerupsUsed')));
      statRow('payouts-normal', t('divePayoutsNormal'), num(diveN('interestNormal')));
      statRow('payouts-critical', t('divePayoutsCritical'), num(diveN('interestCritical')));
      statRow('payouts-super', t('divePayoutsSuper'), num(diveN('interestSuperCritical')));
      const usedById = life.powerupsUsedById && typeof life.powerupsUsedById === 'object' ? life.powerupsUsedById : {};
      for (const id of ['freeze', 'skip', 'double', 'second-chance']) {
        const n = Math.max(0, Math.floor(Number(usedById[id]) || 0));
        if (n > 0) statRow('powerup-' + id, powerupLabel(id), num(n));
      }
      body.appendChild(statsBox);
      const progSkins = ownedIn(KO.SKINS, safe.skins || { owned: ['krill'] });
      const progAcc = ownedIn(KO.ACCESSORIES, safe.accessories || { owned: [] });
      const progTrail = ownedIn(KO.TRAILS, safe.trails || { owned: [] });
      const progOwned = progSkins + progAcc + progTrail;
      const progTotal = (KO.SKINS || []).length + (KO.ACCESSORIES || []).length + (KO.TRAILS || []).length;
      const progPct = progTotal ? Math.round((progOwned / progTotal) * 100) : 0;
      const progAchGot = Array.isArray(safe.achievements) ? safe.achievements.length : 0;
      const progAchTotal = (KO.ACHIEVEMENTS || []).length;
      const prog = el('div', 'ko-collection-progress');
      prog.dataset.ko = 'collection-progress';
      prog.dataset.owned = String(progOwned); prog.dataset.total = String(progTotal); prog.dataset.pct = String(progPct);
      prog.dataset.ach = String(progAchGot); prog.dataset.achTotal = String(progAchTotal);
      prog.appendChild(el('b', 'ko-progress-title', t('collectionProgress')));
      const progTrack = el('div', 'ko-progress-track');
      const progFill = el('i', 'ko-progress-fill');
      progFill.style.width = progPct + '%';
      progTrack.appendChild(progFill);
      prog.appendChild(progTrack);
      prog.appendChild(el('span', 'ko-progress-text', tf('collectionProgressCosmetics', { a: num(progOwned), b: num(progTotal), pct: num(progPct) })));
      prog.appendChild(el('span', 'ko-progress-ach', tf('collectionProgressAch', { a: num(progAchGot), b: num(progAchTotal) })));
      body.appendChild(prog);
      const section = (title, key, owned, total) => {
        const wrap = el('div', 'ko-collection-section');
        wrap.dataset.ko = 'collection-' + key;
        wrap.hidden = collectionFilter !== 'all' && collectionFilter !== key;
        wrap.appendChild(el('h4', 'ko-reqs-title', title));
        const count = el('span', 'ko-collection-count', tf('collectionCount', { a: num(owned), b: num(total) }));
        count.dataset.ko = 'collection-section-count';
        count.dataset.section = key;
        wrap.appendChild(count);
        const grid = el('div', 'ko-collection-grid');
        wrap.appendChild(grid);
        body.appendChild(wrap);
        return grid;
      };

      const friendList = Array.isArray(safe.friends) ? safe.friends : (KO.friendsFor ? KO.friendsFor(safe.level || 1) : []);
      const friendProg = KO.friendProgressFor ? KO.friendProgressFor(safe.level || 1) : [];
      const friendPct = {};
      for (const fp of friendProg) friendPct[fp.id] = fp.progressPct;
      const friendGrid = section(t('collectionFriends'), 'friends', friendList.filter((f) => f.unlocked).length, friendList.length);
      for (const f of friendList) {
        if (!matchesSearch(f)) continue;
        if (searchQuery && sectionVisible('friends')) searchHits = true;
        const card = el('div', 'ko-friend-card ko-collection-friend');
        card.dataset.ko = 'collection-friend';
        card.dataset.friend = f.id;
        card.dataset.level = String(f.level);
        card.dataset.unlocked = f.unlocked ? 'true' : 'false';
        card.appendChild(el('b', 'ko-friend-name', locName(f)));
        card.appendChild(el('span', 'ko-friend-passive', locPassive(f)));
        card.appendChild(el('span', 'ko-friend-state', f.unlocked ? t('collectionOwned') : tf('friendsLocked', { n: num(f.level) })));
        const pct = friendPct[f.id] !== undefined ? friendPct[f.id] : (f.unlocked ? 100 : 0);
        const pRow = el('div', 'ko-friend-progress');
        pRow.dataset.ko = 'friend-progress';
        pRow.dataset.friend = f.id;
        pRow.dataset.pct = String(pct);
        const pTrack = el('div', 'ko-friend-track');
        const pFill = el('i', 'ko-friend-fill');
        pFill.style.width = pct + '%';
        pTrack.appendChild(pFill);
        pRow.appendChild(pTrack);
        pRow.appendChild(el('span', 'ko-friend-pct', tf('collectionFriendProgress', { n: num(pct) })));
        card.appendChild(pRow);
        friendGrid.appendChild(card);
      }
      const nextFriend = friendList.find((f) => !f.unlocked);
      if (nextFriend) addNext(friendGrid, tf('collectionNextFriend', { name: locName(nextFriend), level: num(nextFriend.level) }), 'friend');

      const skinsState = safe.skins || { owned: [], equipped: 'krill' };
      const accState = safe.accessories || { owned: [], equipped: 'none' };
      const trailState = safe.trails || { owned: [], equipped: 'none' };
      const skinGrid = section(t('collectionSkins'), 'skins', ownedIn(KO.SKINS, skinsState), (KO.SKINS || []).length);
      for (const item of sortItems(KO.SKINS, skinsState)) {
        if (!matchesSearch(item)) continue;
        const owned = item.price === 0 || (Array.isArray(skinsState.owned) && skinsState.owned.indexOf(item.id) >= 0);
        if (collectionOwnedOnly && !owned) continue;
        if (searchQuery && sectionVisible('skins')) searchHits = true;
        skinGrid.appendChild(collectionItemCard('skin', item, skinsState, safe, skinEq, accEq));
      }
      const nextSkin = nextLocked(KO.SKINS, skinsState);
      if (nextSkin) addNext(skinGrid, tf('collectionNext', { name: locName(nextSkin), price: num(nextSkin.price) + ' ' + t('gems') }), 'skin');
      const accGrid = section(t('collectionAccessories'), 'accessories', ownedIn(KO.ACCESSORIES, accState), (KO.ACCESSORIES || []).length);
      for (const item of sortItems(KO.ACCESSORIES, accState)) {
        if (!matchesSearch(item)) continue;
        const owned = item.price === 0 || (Array.isArray(accState.owned) && accState.owned.indexOf(item.id) >= 0);
        if (collectionOwnedOnly && !owned) continue;
        if (searchQuery && sectionVisible('accessories')) searchHits = true;
        accGrid.appendChild(collectionItemCard('accessory', item, accState, safe, skinEq, accEq));
      }
      const nextAcc = nextLocked(KO.ACCESSORIES, accState);
      if (nextAcc) addNext(accGrid, tf('collectionNext', { name: locName(nextAcc), price: num(nextAcc.price) + ' ' + t('bucks') }), 'accessory');
      const trailGrid = section(t('collectionTrails'), 'trails', ownedIn(KO.TRAILS, trailState), (KO.TRAILS || []).length);
      for (const item of sortItems(KO.TRAILS, trailState)) {
        if (!matchesSearch(item)) continue;
        const owned = item.price === 0 || (Array.isArray(trailState.owned) && trailState.owned.indexOf(item.id) >= 0);
        if (collectionOwnedOnly && !owned) continue;
        if (searchQuery && sectionVisible('trails')) searchHits = true;
        trailGrid.appendChild(collectionItemCard('trail', item, trailState, safe, skinEq, accEq));
      }
      const nextTrail = nextLocked(KO.TRAILS, trailState);
      if (nextTrail) addNext(trailGrid, tf('collectionNext', { name: locName(nextTrail), price: num(nextTrail.price) + ' ' + t('bucks') }), 'trail');

      const got = Array.isArray(safe.achievements) ? safe.achievements : [];
      const achProg = KO.achievementProgress ? KO.achievementProgress(safe) : [];
      const progById = {};
      for (const ap of achProg) progById[ap.id] = ap;
      const achGrid = section(t('achievementsTitle'), 'achievements', got.length, (KO.ACHIEVEMENTS || []).length);
      for (const a of (KO.ACHIEVEMENTS || [])) {
        if (!matchesSearch(a)) continue;
        const isUnlocked = got.indexOf(a.id) >= 0;
        if (collectionOwnedOnly && !isUnlocked) continue;
        if (searchQuery && sectionVisible('achievements')) searchHits = true;
        const card = el('div', 'ko-ach-card ko-collection-ach');
        card.dataset.ko = 'collection-achievement';
        card.dataset.id = a.id;
        card.dataset.unlocked = isUnlocked ? 'true' : 'false';
        card.appendChild(el('b', 'ko-ach-name', locName(a)));
        card.appendChild(el('span', 'ko-ach-desc', locDesc(a)));
        card.appendChild(el('span', 'ko-ach-state', isUnlocked ? t('collectionAchDone') : t('collectionAchLocked')));
        const ap = progById[a.id] || { value: isUnlocked ? a.goal : 0, goal: a.goal, pct: isUnlocked ? 100 : 0 };
        const pRow = el('div', 'ko-ach-progress');
        pRow.dataset.ko = 'achievement-progress';
        pRow.dataset.id = a.id;
        pRow.dataset.pct = String(ap.pct);
        const pTrack = el('div', 'ko-ach-track');
        const pFill = el('i', 'ko-ach-fill');
        pFill.style.width = ap.pct + '%';
        pTrack.appendChild(pFill);
        pRow.appendChild(pTrack);
        pRow.appendChild(el('span', 'ko-ach-pct', tf('achievementProgress', { a: num(ap.value), b: num(ap.goal) })));
        card.appendChild(pRow);
        achGrid.appendChild(card);
      }
      let nextAch = null;
      for (const a of (KO.ACHIEVEMENTS || [])) {
        if (got.indexOf(a.id) >= 0) continue;
        const ap = progById[a.id] || { value: 0, goal: a.goal, pct: 0 };
        if (!nextAch || ap.pct > nextAch.ap.pct) nextAch = { a: a, ap: ap };
      }
      if (nextAch) addNext(achGrid, tf('collectionNextAch', { name: locName(nextAch.a), a: num(nextAch.ap.value), b: num(nextAch.ap.goal) }), 'achievement');

      const evWrap = el('div', 'ko-collection-section ko-collection-events');
      evWrap.dataset.ko = 'collection-events';
      evWrap.hidden = !(collectionFilter === 'all' || collectionFilter === 'achievements') || collectionOwnedOnly;
      evWrap.appendChild(el('h4', 'ko-reqs-title', t('collectionEvents')));
      const evCount = el('span', 'ko-collection-count', tf('collectionEventsCount', { n: num((KO.DEEP_EVENT_TYPES || []).length) }));
      evCount.dataset.ko = 'collection-section-count';
      evCount.dataset.section = 'events';
      evWrap.appendChild(evCount);
      const evGrid = el('div', 'ko-collection-grid');
      const findCounts = todayFindCounts();
      let evHits = 0;
      const evVisible = !(evWrap.hidden);
      for (const type of (KO.DEEP_EVENT_TYPES || [])) {
        const info = KO.DEEP_EVENTS && KO.DEEP_EVENTS[type];
        if (!info) continue;
        if (!matchesSearch(info)) continue;
        evHits += 1;
        if (searchQuery && evVisible) searchHits = true;
        const card = el('div', 'ko-event-card');
        card.dataset.ko = 'collection-event';
        card.dataset.event = type;
        const art = el('span', 'ko-event-art ko-event-art-' + type);
        art.appendChild(el('i', 'ko-event-px'));
        card.appendChild(art);
        const txt = el('span', 'ko-event-copy');
        txt.appendChild(el('b', 'ko-event-name', locName(info) || type));
        txt.appendChild(el('span', 'ko-event-desc', locDesc(info) || ''));
        const fc = Number(findCounts[type]) || 0;
        if (fc > 0) {
          const badge = el('span', 'ko-event-today', tf('eventToday', { n: num(fc) }));
          badge.dataset.ko = 'collection-event-today';
          badge.dataset.event = type;
          badge.dataset.count = String(fc);
          txt.appendChild(badge);
        }
        card.appendChild(txt);
        evGrid.appendChild(card);
      }
      evWrap.appendChild(evGrid);
      if (searchQuery && !evHits) evWrap.hidden = true;
      body.appendChild(evWrap);
      const setMatches = (KO.SETS || []).filter((st) => {
        if (!searchQuery) return true;
        const hay = [locPack(st.name), locPack(st.effect), st.id].filter(Boolean).join(' ').toLowerCase();
        return hay.indexOf(searchQuery) >= 0;
      });
      if (collectionFilter === 'all' && !collectionOwnedOnly && setMatches.length) {
        if (searchQuery) searchHits = true;
        const setWrap = el('div', 'ko-collection-section ko-collection-sets');
        setWrap.dataset.ko = 'collection-sets';
        setWrap.appendChild(el('h4', 'ko-reqs-title', t('collectionSets')));
        const setGrid = el('div', 'ko-set-grid');
        for (const st of setMatches) {
          const active = safe.activeSet === st.id;
          const card = el('div', 'ko-set-card');
          card.dataset.ko = 'collection-set';
          card.dataset.set = st.id;
          card.dataset.active = active ? 'true' : 'false';
          const accOk = Array.isArray(st.accessories) ? (safe.accessories && Array.isArray(safe.accessories.owned) && st.accessories.some((a) => a === (safe.accessories && safe.accessories.equipped))) : true;
          const equipped = !!(safe.skins && safe.skins.equipped === st.skin && safe.trails && safe.trails.equipped === st.trail && (Array.isArray(st.accessories) ? st.accessories.includes(safe.accessories && safe.accessories.equipped) : safe.accessories && safe.accessories.equipped === st.accessories));
          card.dataset.equipped = equipped ? 'true' : 'false';
          card.appendChild(el('b', 'ko-set-name', locPack(st.name)));
          card.appendChild(el('span', 'ko-set-effect', locPack(st.effect)));
          const state = el('span', 'ko-set-state', active ? t('collectionSetActive') : t('collectionSetInactive'));
          card.appendChild(state);
          setGrid.appendChild(card);
        }
        setWrap.appendChild(setGrid);
        body.appendChild(setWrap);
      }
      if (searchQuery && !searchHits) {
        const empty = el('p', 'ko-soft ko-collection-empty', tf('collectionSearchEmpty', { q: collectionSearch.trim() }));
        empty.dataset.ko = 'collection-search-empty';
        body.appendChild(empty);
      }
      collectionEl.appendChild(body);
    }

    /* --- prompt flow -------------------------------------------------------- */
    function paintPetRide() {
      const box = petRideEl || (topbarRefs && topbarRefs.petRide);
      if (!box) return;
      const h = host();
      let info = null;
      if (h && typeof h.petDive === 'function') {
        try { info = h.petDive(); } catch (_) { info = null; }
      }
      const pets = info && Array.isArray(info.pets) ? info.pets : [];
      box.textContent = '';
      if (!pets.length) {
        box.hidden = true;
        box.dataset.petRideCount = '0';
        box.dataset.petFx = '';
        return;
      }
      box.hidden = false;
      box.dataset.petRideCount = String(pets.length);
      box.dataset.petFx = info && info.fx ? JSON.stringify(info.fx) : '';
      for (const pet of pets) {
        if (!pet || !pet.name) continue;
        const item = el('div', 'ko-pet-ride-item');
        item.dataset.ko = 'pet-ride-item';
        item.dataset.pet = String(pet.name);
        item.dataset.petAbility = String(pet.ability || '');
        const art = el('span', 'ko-pet-ride-art');
        art.setAttribute('aria-hidden', 'true');
        art.innerHTML = String(pet.art || '');
        item.appendChild(art);
        const text = el('span', 'ko-pet-ride-text');
        text.appendChild(el('b', 'ko-pet-ride-name', String(pet.name)));
        const bubble = el('span', 'ko-pet-ride-bubble', String(pet.bubble || pet.effectText || ''));
        bubble.dataset.ko = 'pet-ride-bubble';
        text.appendChild(bubble);
        item.appendChild(text);
        box.appendChild(item);
      }
    }
    function paintTopbar(st, depth) {
      if (!topbarRefs) return;
      const stSafe = st || { level: 1, kp: 0, next: null, gems: 0 };
      topbarRefs.scoreVal.textContent = num(Math.round(depth)) + 'm';
      const depthNow = Math.round(depth);
      topbarRefs.score.dataset.depth = String(depthNow);
      topbarRefs.score.dataset.record = String(Number(stSafe.record && stSafe.record.best) || 0);
      topbarRefs.score.dataset.today = String(Number(stSafe.record && stSafe.record.today) || 0);
      if (topbarDepthPrev !== null && depthNow > topbarDepthPrev) {
        topbarRefs.score.dataset.ticks = String((Number(topbarRefs.score.dataset.ticks) || 0) + 1);
        if (motionOK()) {
          topbarRefs.score.classList.remove('ko-depth-tick');
          void topbarRefs.score.offsetWidth;
          topbarRefs.score.classList.add('ko-depth-tick');
          if (topbarDepthPopTimer !== null) clearTimeout(topbarDepthPopTimer);
          topbarDepthPopTimer = setTimeout(() => {
            topbarDepthPopTimer = null;
            if (topbarRefs && topbarRefs.score) topbarRefs.score.classList.remove('ko-depth-tick');
          }, 360);
        }
      }
      topbarDepthPrev = depthNow;
      if (mode === 'entry') {
        topbarRefs.progress.textContent = stSafe.remaining === 0 ? t('total') : t('today');
      } else if (mode === 'end') {
        topbarRefs.progress.textContent = t('total');
      } else if (mode === 'shop') {
        topbarRefs.progress.textContent = t('shopKrillionTitle');
      } else {
        const total = free ? (queue.length || KO.PROMPTS.length) : stSafe.dayPrompts;
        const shown = free ? promptNo : Math.min(total, promptNo);
        if (!free && stSafe.mode === 'balatro') {
          const ante = Math.max(1, Math.min(8, Math.floor((Math.max(1, shown) - 1) / 5) + 1));
          topbarRefs.progress.textContent = tf('antePrompt', { n: ante, a: num(shown), b: num(total) });
          topbarRefs.progress.dataset.ante = String(ante);
        } else {
          topbarRefs.progress.textContent = tf('promptOf', { a: num(shown), b: num(total) });
          delete topbarRefs.progress.dataset.ante;
        }
      }
      topbarRefs.purseVal.textContent = num(stSafe.gems || 0);
      topbarRefs.purse.setAttribute('aria-label', t('gems') + ': ' + num(stSafe.gems || 0));
      topbarRefs.bucksVal.textContent = fmtBucks(stSafe.bucks || 0);
      topbarRefs.bucks.setAttribute('aria-label', t('bucks') + ': ' + fmtBucks(stSafe.bucks || 0));
      topbarRefs.bucks.dataset.bucks = String(Math.round((Number(stSafe.bucks) || 0) * 100) / 100);
      if (topbarRefs.streak) {
        const streakN = Math.max(0, Math.floor(Number(stSafe.streak) || 0));
        const mult = Number(stSafe.streakMult) || (KO.streakMultFor ? KO.streakMultFor(streakN) : 1);
        const multText = '×' + (Math.round(mult * 10) / 10).toFixed(1).replace(/\.0$/, '');
        topbarRefs.streak.hidden = false;
        topbarRefs.streak.dataset.streak = String(streakN);
        topbarRefs.streak.dataset.mult = String(Math.round(mult * 100) / 100);
        const streakMax = streakN >= 6;
        topbarRefs.streak.classList.toggle('ko-streak-max', streakMax);
        topbarRefs.streak.dataset.max = String(streakMax);
        if (topbarStreakPrev !== null && streakN > topbarStreakPrev) {
          topbarRefs.streak.dataset.pops = String((Number(topbarRefs.streak.dataset.pops) || 0) + 1);
          if (motionOK()) {
            topbarRefs.streak.classList.remove('ko-streak-pop');
            void topbarRefs.streak.offsetWidth;
            topbarRefs.streak.classList.add('ko-streak-pop');
            if (topbarStreakPopTimer !== null) clearTimeout(topbarStreakPopTimer);
            topbarStreakPopTimer = setTimeout(() => {
              topbarStreakPopTimer = null;
              if (topbarRefs && topbarRefs.streak) topbarRefs.streak.classList.remove('ko-streak-pop');
            }, 420);
          }
        }
        topbarStreakPrev = streakN;
        if (topbarRefs.streakVal) topbarRefs.streakVal.textContent = multText;
        if (topbarRefs.streakPips) {
          const lit = Math.min(6, streakN);
          topbarRefs.streakPips.dataset.streak = String(streakN);
          topbarRefs.streakPips.dataset.lit = String(lit);
          topbarRefs.streakPips.dataset.max = String(streakMax);
          topbarRefs.streakPips.setAttribute('aria-label', streakMax ? tf('streakPips', { n: num(streakN) }) + ' · ' + t('streakMax') : tf('streakPips', { n: num(streakN) }));
          const dots = topbarRefs.streakPips.children;
          for (let i = 0; i < dots.length; i += 1) dots[i].classList.toggle('ko-on', i < lit);
        }
      }
      if (topbarRefs.setChip) {
        const setInfo = stSafe.activeSetInfo || null;
        topbarRefs.setChip.hidden = !setInfo;
        topbarRefs.setChip.dataset.set = setInfo ? String(setInfo.id) : '';
        topbarRefs.setChip.textContent = setInfo ? tf('setActiveChip', { name: String(setInfo.name || '') }) : '';
        topbarRefs.setChip.title = setInfo ? String(setInfo.effect || '') : '';
      }
      if (topbarRefs.shieldChip) {
        const shieldOn = free ? true : stSafe.shield === true;
        topbarRefs.shieldChip.hidden = !shieldOn;
        topbarRefs.shieldChip.dataset.shield = shieldOn ? 'true' : 'false';
        topbarRefs.shieldChip.textContent = shieldOn ? t('shieldLabel') : '';
        topbarRefs.shieldChip.title = shieldOn ? t('shieldDesc') : '';
        topbarRefs.shieldChip.setAttribute('aria-label', shieldOn ? t('shieldDesc') : '');
      }
      paintSound();
      topbarRefs.lv.textContent = t('levelShort') + num(stSafe.level || 1);
      const levelNow = Math.max(1, Math.floor(Number(stSafe.level) || 1));
      if (topbarLevelPrev !== null && levelNow > topbarLevelPrev && motionOK()) {
        topbarRefs.lv.classList.remove('ko-kp-level-pop');
        void topbarRefs.lv.offsetWidth;
        topbarRefs.lv.classList.add('ko-kp-level-pop');
        if (topbarLevelPopTimer !== null) clearTimeout(topbarLevelPopTimer);
        topbarLevelPopTimer = setTimeout(() => {
          topbarLevelPopTimer = null;
          if (topbarRefs && topbarRefs.lv) topbarRefs.lv.classList.remove('ko-kp-level-pop');
        }, 600);
      }
      topbarLevelPrev = levelNow;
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
      if (kpFx) {
        const frac = clamp(kpFxCurrent(), 0, 1);
        topbarRefs.fill.style.width = (frac * 100).toFixed(1) + '%';
        topbarRefs.fill.dataset.fill = frac.toFixed(4);
      }
      topbarRefs.levelRow.dataset.level = String(stSafe.level || 1);
      topbarRefs.levelRow.dataset.kp = String(stSafe.kp || 0);
      if (stSafe.next) {
        topbarRefs.levelRow.dataset.have = String(stSafe.next.have);
        topbarRefs.levelRow.dataset.need = String(stSafe.next.span);
      }
    }
    function paintFaucetCorner(st) {
      if (!faucetCornerEl) return;
      const show = !!(st && st.faucetCornerReady && Array.isArray(st.vouchers) && st.vouchers.includes('faucet-corner'));
      faucetCornerEl.hidden = !show;
      faucetCornerEl.dataset.ready = show ? 'true' : 'false';
      faucetCornerEl.textContent = t('shopFaucetReady');
      faucetCornerEl.setAttribute('aria-label', t('shopFaucetAria'));
    }

    function paintClock() {
      const rest = Math.max(0, clockEnd - Date.now());
      const secs = Math.ceil(rest / 1000);
      if (clockRefs.num) clockRefs.num.textContent = String(secs);
      const frozenNow = Date.now() < clockFreezeUntil;
      if (clockRefs.clock) {
        clockRefs.clock.dataset.left = String(secs);
        clockRefs.clock.dataset.frozen = String(clockFreezeCount);
        clockRefs.clock.dataset.frozenNow = frozenNow ? 'true' : 'false';
        clockRefs.clock.classList.toggle('ko-frozen', frozenNow);
        clockRefs.clock.style.setProperty('--ko-clock', (rest / Math.max(1, clockTotal)).toFixed(3));
      }
      if (clockRefs.freeze) {
        clockRefs.freeze.hidden = !frozenNow;
        clockRefs.freeze.textContent = frozenNow ? t('freezeBadge') : '';
      }
      if (clockRefs.frost) clockRefs.frost.hidden = !frozenNow;
      if (clockRefs.flakes) clockRefs.flakes.hidden = !frozenNow;
      const active = Math.ceil(CLOCK_SEGMENTS * rest / Math.max(1, clockTotal));
      for (let i = 0; i < clockRefs.segs.length; i += 1) {
        if (clockRefs.segs[i]) clockRefs.segs[i].classList.toggle('ko-on', i < active);
      }
    }
    function armClock() {
      stopClock();
      if (!current) return;
      const st = statusNow();
      clockPrompt = current.id;
      clockPromptPos = promptNo;
      clockTotal = (st && (st.effectiveTimerMs || st.timerMs)) || KO.TIMER_MS;
      const sp = oceanSpeedInfo();
      const inv = Number(sp.invincible) > 0 ? Number(sp.invincible) : 1;
      if (inv > 1) clockTotal = Math.max(1000, Math.round(clockTotal / inv));
      clockEnd = Date.now() + clockTotal;
      clockTick = 0; clockFreezeCount = 0; clockFreezeUntil = 0;
      const packActive = st && st.divePack && st.divePack.powerups && st.divePack.powerups.active;
      if (packActive && packActive.id === 'freeze' && packActive.promptId === current.id) {
        clockFreezeCount = 1;
        clockFreezeUntil = Date.now() + 1000;
        freezeFlashTimer = setTimeout(() => { freezeFlashTimer = null; clockFreezeUntil = 0; paintClock(); }, 1000);
      }
      paintClock();
      ticker = setInterval(paintClock, 200);
      timer = setTimeout(() => { timer = null; timeUp(); }, clockTotal);
      /* The Icy Set: every 2 s of elapsed prompt time rolls a seeded 20%
         chance to pause the clock for 1 s. It never rolls in the last
         second, so a freeze can never postpone a clock that is already
         about to expire. */
      freezeTimer = setInterval(() => {
        if (!current || mode !== 'ask' || !clockStarted) return;
        const nowSt = statusNow();
        if (!nowSt || nowSt.activeSet !== 'icy-set') return;
        clockTick += 1;
        if (clockEnd - Date.now() <= 1000) return;
        if (KO.icyFreezeFor && KO.icyFreezeFor(nowSt.date, clockPromptPos, clockTick)) {
          clockEnd += 1000;
          clockTotal += 1000;
          clockFreezeCount += 1;
          clockFreezeUntil = Date.now() + 1000;
          if (freezeFlashTimer !== null) clearTimeout(freezeFlashTimer);
          freezeFlashTimer = setTimeout(() => { freezeFlashTimer = null; clockFreezeUntil = 0; paintClock(); }, 1000);
          if (timer !== null) clearTimeout(timer);
          const remain = Math.max(0, clockEnd - Date.now());
          timer = setTimeout(() => { timer = null; timeUp(); }, remain);
          paintClock();
        }
      }, 2000);
    }
    function startClock() {
      if (!current || clockStarted || mode !== 'ask') return;
      stopCountdown();
      clockStarted = true;
      duplicateMsg = null;
      refusedMsg = null;
      armClock();
      paint();
      focusInput();
    }
    function scheduleCountdown() {
      stopCountdown();
      if (free || !current || clockStarted || mode !== 'ask') return;
      clockCountdown = COUNTDOWN_START;
      const paintCount = () => {
        if (!centerEl) return;
        const node = centerEl.querySelector('[data-ko="clock-count"]');
        if (node) node.textContent = tf('clockStarting', { n: String(clockCountdown) });
      };
      paintCount();
      countdownTimer = setInterval(() => {
        if (mode !== 'ask' || clockStarted || !current) { stopCountdown(); return; }
        clockCountdown -= 1;
        if (clockCountdown <= 0) { stopCountdown(); startClock(); return; }
        paintCount();
      }, 1000);
    }
    function focusInput() {
      if (!centerEl) return;
      const input = centerEl.querySelector('[data-ko="input"]');
      if (input && typeof input.focus === 'function') { try { input.focus(); } catch (_) {} }
    }
    function nextDailyPrompt() {
      const st = statusNow();
      if (!st) { mode = 'entry'; current = null; paint(); return; }
      if (st.shopPending) { enterShop(st); paint(); return; }
      const led = ledger();
      while (qpos < queue.length && led[queue[qpos].id]) qpos += 1;
      if (qpos >= queue.length) {
        const shelf = (st.prompts || []).slice();
        if (shelf.length > queue.length) {
          queue = shelf; divePrompts = shelf.slice(); qpos = 0;
          while (qpos < queue.length && led[queue[qpos].id]) qpos += 1;
        }
      }
      if (qpos >= queue.length) { mode = 'entry'; current = null; clockStarted = false; stopClock(); paint(); return; }
      current = queue[qpos];
      promptNo = Math.min(st.dayPrompts, (st.answered || 0) + 1);
      clockStarted = false; duplicateMsg = null; refusedMsg = null; oops = null; verdict = null;
      stopClock(); stopSink(); sink = null;
      mode = 'ask';
      paint();
      scheduleCountdown();
    }
    function nextFreePrompt() {
      if (!statusNow()) { mode = 'entry'; current = null; paint(); return; }
      if (!queue.length || qpos >= queue.length) { queue = KO.unlimitedOrder(); qpos = 0; }
      current = queue[qpos];
      qpos += 1;
      promptNo = freeCount + 1;
      clockStarted = false; duplicateMsg = null; refusedMsg = null; oops = null; verdict = null;
      stopClock(); stopSink(); stopVerdict(); sink = null;
      mode = 'ask';
      startClock();
    }
    function openModes() {
      stopClock(); stopSink(); stopVerdict(); sink = null; verdict = null;
      mode = 'entry'; free = false; current = null; clockStarted = false; duplicateMsg = null; refusedMsg = null; packMsg = '';
      lastEvent = null;
      paint();
    }
    function startDay(requestedMode) {
      let st = statusNow();
      if (!st) return;
      if (requestedMode === 'classic' || requestedMode === 'balatro') {
        const hm = host();
        if (hm && typeof hm.setMode === 'function') {
          try {
            const mr = hm.setMode(requestedMode);
            if (!mr || mr.ok === false) { showToast(t('writeFail')); return; }
          } catch (_) { showToast(t('writeFail')); return; }
          st = statusNow() || st;
        }
      }
      if ((st.answered || 0) >= (st.dayPrompts || 0) || st.remaining <= 0) {
        const h = host();
        if (h && typeof h.nextDive === 'function') {
          let r = null;
          try { r = h.nextDive(); } catch (_) { showToast(t('writeFail')); return; }
          if (!r || r.ok === false) { showToast(t('writeFail')); return; }
          if (Number(r.diveCost) > 0) showToast(tf('diveCostToast', { n: num(r.diveCost) }));
          st = statusNow() || st;
        }
      }
      free = false; queue = (st.prompts || []).slice(); qpos = 0;
      divePrompts = (st.prompts || []).slice();
      diveAnswered = Object.assign({}, ledger());
      accepted = new Set(); runAnswers = []; runDepth = st.depth || 0; freeDepth = 0; freeCount = 0;
      closing = null; oops = null; levelNote = null; ballastNote = null; duplicateMsg = null; refusedMsg = null; clockStarted = false; packMsg = '';
      air = airMax; verdict = null;
      sink = null; stopClock(); stopSink(); stopVerdict(); drawerOpen = false;
      lastEvent = null; clearAchievementToast();
      nextDailyPrompt();
    }
    function startFree() {
      const h = host();
      let stFree = null;
      try { stFree = h ? (typeof h.peek === 'function' ? h.peek() : h.status()) : null; } catch (_) { stFree = null; }
      if (!stFree) return;
      free = true; freeDepth = 0; freeCount = 0; runDepth = 0;
      divePrompts = []; diveAnswered = {};
      queue = KO.unlimitedOrder(); qpos = 0;
      accepted = new Set(); runAnswers = []; closing = null; oops = null; levelNote = null; ballastNote = null; duplicateMsg = null; refusedMsg = null; packMsg = '';
      clockStarted = false; air = airMax; verdict = null;
      sink = null; stopClock(); stopSink(); stopVerdict(); drawerOpen = false;
      lastEvent = null; clearAchievementToast();
      nextFreePrompt();
    }
    function playComboBreak() {
      if (!overlay) return;
      const box = centerEl || overlay;
      box.classList.remove('ko-combo-break');
      void box.offsetWidth;
      box.classList.add('ko-combo-break');
      showToast(t('comboBroken'));
      if (comboBreakTimer !== null) clearTimeout(comboBreakTimer);
      comboBreakTimer = setTimeout(() => {
        comboBreakTimer = null;
        if (centerEl) centerEl.classList.remove('ko-combo-break');
        if (overlay) overlay.classList.remove('ko-combo-break');
      }, 650);
    }
    function recordAnswer(r, text, timedOut) {
      const prompt = current;
      const ans = {
        promptId: prompt.id, prompt: prompt, text: text || '', timedOut: timedOut === true,
        correct: r.correct === true, depth: Number(r.depth) || 0, rarity: r.rarity || prompt.rarity,
        weird: r.weird === true, weirdScore: Number(r.weirdScore) || 0, weirdBand: r.weirdBand || null,
        crit: r.crit === true, ballast: typeof r.ballast === 'number' ? r.ballast : 1,
        xp: Number(r.xp) || 0, kp: Number(r.kp) || 0, gems: Number(r.gems) || 0, bonus: Number(r.bonus) || 0,
        bucks: Number(r.bucks) || 0, bucksBase: Number(r.bucksBase) || 0, bucksInterest: Number(r.bucksInterest) || 0, interest: Number(r.interest) || 0, cashInterest: Number(r.cashInterest) || 0, treasureBucks: Number(r.treasureBucks) || 0, treasures: Array.isArray(r.treasures) ? r.treasures.slice() : [], perfectBucks: Number(r.perfectBucks) || 0,
        speedBucks: Number(r.speedBucks) || 0, speedLeftMs: Number(r.speedLeftMs) || 0, speedMult: Number(r.speedMult) || 1,
        oceanic: r.oceanic === true, oceanicMult: Number(r.oceanicMult) || 1, pearly: r.pearly === true, pearlyMult: Number(r.pearlyMult) || 1,
        upDown: r.upDown === true, upDownDepth: Number(r.upDownDepth) || 0, upDownXp: Number(r.upDownXp) || 0,
        zap: r.zap === true, zapXp: Number(r.zapXp) || 0, zapKp: Number(r.zapKp) || 0,
        setId: r.setId || null, reefPassed: Number(r.reefPassed) || 0, reefBonusPct: Number(r.reefBonusPct) || 0,
        abyssCutMs: Number(r.abyssCutMs) || 0, lavaCutMs: Number(r.lavaCutMs) || 0,
        combo: Number(r.combo) || 0, comboMult: Number(r.comboMult) || 1, comboBroken: r.comboBroken === true,
        perfect: r.perfect === true, pattern: r.pattern || null, zone: r.zone || null,
        dailyStreak: Number(r.dailyStreak) || 0, dailyNextIn: Number(r.dailyNextIn) || 0, scene: r.scene || null,
        quick: r.quick === true, quickKp: Number(r.quickKp) || 0, quickUsed: Number(r.quickUsed) || 0, quickMax: Number(r.quickMax) || 2,
        milestones: Array.isArray(r.milestones) ? r.milestones.map((x) => ({ depth: Number(x.depth) || 0, bucks: Number(x.bucks) || 0, kp: Number(x.kp) || 0 })) : [],
        milestoneBucks: Number(r.milestoneBucks) || 0, milestoneKp: Number(r.milestoneKp) || 0,
        loot: r.loot ? { type: r.loot.type, bucks: Number(r.loot.bucks) || 0, gems: Number(r.loot.gems) || 0, kp: Number(r.loot.kp) || 0 } : null,
        lootBucks: Number(r.lootBucks) || 0, lootGems: Number(r.lootGems) || 0, lootKp: Number(r.lootKp) || 0,
        recordBroken: r.recordBroken === true, recordPrev: Number(r.recordPrev) || 0, recordNow: Number(r.recordNow) || 0, recordGap: Number(r.recordGap) || 0,
        comeback: r.comeback === true, comebackPct: Number(r.comebackPct) || 0, comebackNext: r.comebackNext || null,
        shieldBlocked: r.shieldBlocked === true, shield: r.shield === true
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
      refusedMsg = null;
      if (!centerEl) return;
      const e2 = centerEl.querySelector('[data-ko="duplicate"]');
      if (e2) { e2.textContent = duplicateMsg; e2.hidden = false; }
    }
    function showRefused(text) {
      duplicateMsg = null;
      refusedMsg = tf('notAccepted', { answer: text });
      if (!centerEl) return;
      const e2 = centerEl.querySelector('[data-ko="duplicate"]');
      if (e2) { e2.textContent = refusedMsg; e2.hidden = false; }
    }
    function submitText(auto) {
      if (!current || mode !== 'ask') return;
      if (!free && !clockStarted) return;
      const input = centerEl && centerEl.querySelector('[data-ko="input"]');
      const raw = input ? input.value : '';
      const text = String(raw == null ? '' : raw).trim();
      if (!text) { if (auto) passNow(true); else focusInput(); return; }
      const key = text.toLowerCase();
      if (accepted.has(key)) {
        if (auto) { passNow(true); return; }
        showDuplicate(); focusInput(); return;
      }
      const id = current.id;
      levelNote = null;
      ballastNote = null;
      lastAnswerResult = null;
      lastEvent = null;
      const beforeKp = free ? null : statusNow();
      const leftMs = (!free && clockStarted) ? Math.max(0, Math.min(clockTotal, clockEnd - Date.now())) : null;
      const h = host();
      if (!h) { if (auto) { passNow(true); return; } showToast(t('noHost')); return; }
      let r = null;
      try { r = free ? h.unlimited(id, text) : h.answer(id, text, leftMs === null ? undefined : { leftMs: leftMs }); } catch (_) { if (auto) { passNow(true); return; } showToast(t('writeFail')); return; }
      if (!r || r.ok === false) {
        if (r && r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; clockStarted = false; stopClock(); paint(); return; }
        if (auto) { passNow(true); return; }
        if (r && r.reason === 'not accepted') {
          const promptText = current ? KO.label(current, short()) : '';
          const refused = { ok: true, correct: false, depth: 0, timedOut: false, refused: true, streakBefore: beforeKp ? Number(beforeKp.streak) || 0 : undefined };
          showSoClose(refused, id, text, false, promptText, beforeKp ? beforeKp.streak : undefined);
          return;
        }
        showRefused(text);
        focusInput();
        return;
      }
      if (r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; clockStarted = false; stopClock(); paint(); return; }
      accepted.add(key);
      refusedMsg = null;
      lastAnswerResult = r;
      stopClock();
      if (!free && r.event && r.event.type) lastEvent = { type: r.event.type, promptId: id, blocked: r.shieldBlocked === true };
      if (!free && Array.isArray(r.achievements) && r.achievements.length) queueAchievementToast(r.achievements);
      const ans = recordAnswer(r, text, false);
      if (!free && r.comboBroken === true) playComboBreak();
      playDiveCue('answer', { ratio: Math.min(1, depthRatio(ans.depth > 0 ? ans.depth : currentDepth) + (Number(r.comboMult) > 1 ? 0.04 : 0)) });
      if (!free && r.crit === true) playDiveCue(r.superCrit === true ? 'supercrit' : 'crit', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) });
      if (!free && r.pearly === true) playDiveCue('pearly', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) });
      if (!free && r.oceanic === true) { playDiveCue('oceanic', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) }); }
      if (!free && r.quick === true) playDiveCue('quick', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) });
      if (!free && Number(r.comboMult) > 1) playDiveCue('combo', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) });
      if (!free && Array.isArray(r.milestones) && r.milestones.length) playDiveCue('milestone', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) });
      if (!free && r.loot && r.loot.type) playDiveCue(r.loot.type === 'jackpot' ? 'jackpot' : 'drop', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) });
      if (!free && r.recordBroken === true) playDiveCue('record', { ratio: depthRatio(ans.depth > 0 ? ans.depth : currentDepth) });
      if (free) {
        freeCount += 1;
        if (r.rarity === 'krillion' || r.answerRarity === 'krillion') {
          const before = air;
          air = Math.min(airMax, air + 1);
          ans.airGain = air - before;
        }
      }
      if (!free && Number(r.kp) > 0) queueKpGainFx(beforeKp, r);
      if (ans.depth > 0) {
        beginSink(r, ans, false);
      } else {
        const promptText = current ? KO.label(current, short()) : '';
        showSoClose(r, id, text, false, promptText, beforeKp ? beforeKp.streak : undefined);
      }
    }
    function passNow(auto) {
      if (!current || mode !== 'ask') return;
      if (!free && !clockStarted) return;
      const id = current.id;
      const promptText = KO.label(current, short());
      levelNote = null;
      ballastNote = null;
      lastAnswerResult = null;
      lastEvent = null;
      const h = host();
      let r = null;
      stopClock();
      if (free) {
        r = { ok: true, correct: false, depth: 0, rarity: current.rarity, timedOut: true, weird: false, weirdScore: 0, weirdBand: null, xp: 0, kp: 0, gems: 0, bonus: 0 };
        air = Math.max(0, air - 1);
      } else {
        if (!h) { showToast(t('noHost')); return; }
        try { r = h.timeout(id); } catch (_) { showToast(t('writeFail')); return; }
        if (!r || r.ok === false) {
          if (r && r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; clockStarted = false; paint(); return; }
          showToast(t('writeFail'));
          return;
        }
        if (r.staleDay) { showToast(t('newDay')); mode = 'entry'; current = null; clockStarted = false; paint(); return; }
        levelNote = levelNoteFor(r);
        ballastNote = ballastNoteFor(r);
        if (r.event && r.event.type) lastEvent = { type: r.event.type, promptId: id, blocked: r.shieldBlocked === true };
        if (Array.isArray(r.achievements) && r.achievements.length) queueAchievementToast(r.achievements);
      }
      const ans = recordAnswer(r, '', true);
      if (!free && r.comboBroken === true) playComboBreak();
      playDiveCue('answer', { ratio: depthRatio(currentDepth) });
      if (free) freeCount += 1;
      showSoClose(r, id, '', true, promptText, r && Number.isFinite(Number(r.streakBefore)) ? Number(r.streakBefore) : undefined);
    }
    function advanceVerdict() {
      stopVerdict();
      if (mode !== 'verdict' || !verdict) return;
      const v = verdict;
      verdict = null;
      if (v.finished) {
        closing = v.result;
        const st = statusNow();
        if (st && st.shopPending) { enterShop(st); paint(); return; }
        mode = 'end'; current = null; clockStarted = false;
        paint();
        return;
      }
      if (free && air <= 0) {
        closing = { bestDepth: freeDepth, totalXp: 0, gems: 0, crit: false, bucks: 0 };
        mode = 'end'; current = null; clockStarted = false;
        paint();
        return;
      }
      if (free) nextFreePrompt();
      else nextDailyPrompt();
    }
    function timeUp() {
      if (!current || mode !== 'ask' || !clockStarted) return;
      submitText(true);
    }
    function beginSink(r, ans, timedOut) {
      stopClock();
      mode = 'sink';
      const fromDepth = currentDepth;
      const targetDepth = free ? freeDepth : Math.max(runDepth, (statusNow() || {}).depth || 0);
      const duration = motionOK() ? sinkDuration(fromDepth, targetDepth) : 0;
      sink = { result: r, answer: ans, fromDepth: fromDepth, targetDepth: targetDepth, startTime: Date.now(), duration: duration, promptText: KO.label(ans.prompt || current, short()) };
      playDiveCue('descent', { ratio: depthRatio(sink.targetDepth) });
      current = null;
      clockStarted = false; duplicateMsg = null; levelNote = null;
      ballastNote = null;
      paint();
      stopSink();
      if (duration <= 0) { finishSink(); return; }
      if (motionOK() && ocean && ocean.krill && ocean.krill.root) {
        const kr = ocean.krill.root;
        kr.style.setProperty('--ko-sink-from', '-38vh');
        kr.style.setProperty('--ko-sink-dur', (duration / 1000).toFixed(2) + 's');
        kr.classList.remove('ko-sinking');
        void kr.offsetWidth;
        kr.classList.add('ko-sinking');
        overlay.classList.add('ko-sinking');
      }
      sinkAnimTimer = setInterval(() => {
        if (mode !== 'sink' || !sink) { if (sinkAnimTimer !== null) { clearInterval(sinkAnimTimer); sinkAnimTimer = null; } return; }
        paint();
      }, 50);
      sinkTimer = setTimeout(() => { sinkTimer = null; finishSink(); }, duration);
    }
    function finishSink() {
      if (!overlay || mode !== 'sink') return;
      const s = sink;
      const r = s && s.result;
      if (sinkAnimTimer !== null) { clearInterval(sinkAnimTimer); sinkAnimTimer = null; }
      if (sinkTimer !== null) { clearTimeout(sinkTimer); sinkTimer = null; }
      sink = null;
      stopSinkAnim();
      if (r && r.correct === true) {
        levelNote = levelNoteFor(r);
        ballastNote = ballastNoteFor(r);
        verdict = {
          correct: true, result: r, answer: s.answer, tier: r.rarity || (s.answer && s.answer.rarity) || 'common',
          depth: Number(r.depth) || 0, pts: Math.round((Number(r.depth) || 0) / 10),
          interest: Number(r.interest) || 0, cashInterest: Number(r.cashInterest) || 0,
          treasureBucks: Number(r.treasureBucks) || 0, treasures: Array.isArray(r.treasures) ? r.treasures.slice() : [],
          perfectBucks: Number(r.perfectBucks) || 0, finished: r.finished === true, promptText: s.promptText || '',
          combo: Number(r.combo) || 0, comboMult: Number(r.comboMult) || 1, perfect: r.perfect === true,
          pattern: r.pattern || null, zone: r.zone || null,
          quick: r.quick === true, quickKp: Number(r.quickKp) || 0,
          milestones: Array.isArray(r.milestones) ? r.milestones.slice() : [], milestoneBucks: Number(r.milestoneBucks) || 0, milestoneKp: Number(r.milestoneKp) || 0,
          loot: r.loot || null, lootBucks: Number(r.lootBucks) || 0, lootGems: Number(r.lootGems) || 0, lootKp: Number(r.lootKp) || 0,
          recordBroken: r.recordBroken === true, recordPrev: Number(r.recordPrev) || 0, recordNow: Number(r.recordNow) || 0, recordGap: Number(r.recordGap) || 0,
          comeback: r.comeback === true, comebackPct: Number(r.comebackPct) || 0, comebackNext: r.comebackNext || null,
          shieldBlocked: r.shieldBlocked === true
        };
        mode = 'verdict'; current = null; clockStarted = false;
        paint();
        if (!free && r.oceanic === true) showToast(t('oceanicLabel') + ' ×' + num(r.oceanicMult || 3));
        stopVerdict();
        verdictTimer = setTimeout(() => { verdictTimer = null; advanceVerdict(); }, VERDICT_MS);
        return;
      }
      finishAnswer(r, false, true);
    }
    function levelNoteFor(r) {
      if (!r || free) return null;
      const parts = [];
      if (r.crit) parts.push(t('crit') + ' · ' + t('critNote'));
      if (r.levelUp) parts.push(tf('levelUp', { n: num(r.levelAfter || 0) }));
      if (Array.isArray(r.unlocked) && r.unlocked.length) {
        const names = r.unlocked.map((id) => (id === 'krillion' ? t('skinPrime') : skinName(id)));
        parts.push(tf('unlocked', { what: names.join(', ') }));
      }
      return parts.length ? parts.join(' · ') : null;
    }
    function ballastNoteFor(r) {
      if (!r || free) return null;
      const b = typeof r.ballast === 'number' ? r.ballast : 1;
      if (!(b < 1)) return null;
      const pct = Math.max(1, Math.round((1 - b) * 100));
      return tf('ballastNote', { n: num(pct) });
    }
    function resultNotesFor(r) {
      if (!r || free) return [];
      const out = [];
      if (Number(r.speedBucks) > 0) out.push({ ko: 'speed-note', text: tf('speedFast', { n: fmtBucks(r.speedBucks) }) });
      if (r.oceanic === true) out.push({ ko: 'oceanic-note', text: t('oceanicLabel') + ' ×' + num(r.oceanicMult || 3) });
      if (r.pearly === true) out.push({ ko: 'pearly-note', text: t('pearlyLabel') + ' ×' + num(r.pearlyMult || 3) });
      if (r.upDown === true) out.push({ ko: 'updown-note', text: tf('upDownLabel', { n: num(r.upDownDepth || 0) }) });
      if (r.zap === true) out.push({ ko: 'zap-note', text: tf('zapLabel', { xp: num(r.zapXp || 0), kp: num(r.zapKp || 0) }) });
      if (Number(r.reefPassed) > 0) out.push({ ko: 'reef-note', text: tf('reefChip', { p: num(r.reefBonusPct || 0) }) });
      if (Number(r.abyssCutMs) > 0) out.push({ ko: 'abyss-note', text: t('shopFaucetReady') + ' · −' + Math.round(Number(r.abyssCutMs) / 60000) + ' min' });
      if (Number(r.lavaCutMs) > 0) out.push({ ko: 'lava-cut-note', text: t('shopFaucetReady') + ' · −' + Math.round(Number(r.lavaCutMs) / 60000) + ' min' });
      if (r.quick === true) out.push({ ko: 'quick-note', text: tf('quickNote', { kp: num(Number(r.quickKp) || 1) }), dataset: { kp: String(Number(r.quickKp) || 1) } });
      if (Array.isArray(r.milestones)) {
        for (const m of r.milestones) {
          let mt = tf('milestoneNote', { depth: num(m.depth), bucks: num(m.bucks || 0) });
          if (Number(m.kp) > 0) mt += tf('milestoneKpLine', { kp: num(m.kp) });
          out.push({ ko: 'milestone-note', text: mt, dataset: { depth: String(Number(m.depth) || 0), bucks: String(Number(m.bucks) || 0), kp: String(Number(m.kp) || 0) } });
        }
      }
      if (r.loot && r.loot.type) {
        const lt = r.loot;
        const ltext = lt.type === 'jackpot'
          ? tf('jackpotLine', { bucks: num(lt.bucks || 0), gems: num(lt.gems || 0), kp: num(lt.kp || 0) })
          : lt.type === 'chest' ? tf('dropChest', { bucks: num(lt.bucks || 0) }) : tf('dropGems', { gems: num(lt.gems || 0) });
        out.push({ ko: 'loot-note', text: ltext, dataset: { type: String(lt.type), bucks: String(Number(lt.bucks) || 0), gems: String(Number(lt.gems) || 0), kp: String(Number(lt.kp) || 0) } });
      }
      if (r.recordBroken === true) out.push({ ko: 'record-flash', text: tf('recordBrokenLine', { n: num(Number(r.recordNow) || Number(r.bestDepth) || 0) }), dataset: { record: String(Number(r.recordNow) || 0) } });
      if (r.comeback === true) out.push({ ko: 'comeback-note', text: tf('comebackHit', { pct: num(Math.round((Number(r.comebackPct) || 0) * 100)) }), dataset: { active: 'true' } });
      if (r.shieldBlocked === true) out.push({ ko: 'shield-note', text: t('shieldBlocked'), dataset: { blocked: 'true' } });
      if (r.powerup && r.powerup.id) out.push({ ko: 'powerup-result', text: tf('powerupResult', { name: powerupLabel(r.powerup.id) }), dataset: { powerup: String(r.powerup.id) } });
      if (r.skipped === true) out.push({ ko: 'skip-result', text: t('skipResult'), dataset: { skipped: 'true' } });
      if (r.golden && r.golden.hit) {
        const paid = Number(r.golden.paid) || 0;
        const pending = Number(r.golden.pending) || 0;
        out.push({ ko: 'golden-result', text: paid > 0 ? tf('goldenPaid', { n: fmtBucks(paid) }) : tf('goldenPending', { n: fmtBucks(pending || Number(r.golden.bucks) || 0) }), dataset: { hit: 'true', paid: String(paid), pending: String(pending) } });
      }
      if (r.wager && r.wager.settled) out.push({ ko: 'wager-result', text: tf('summaryWager', { n: fmtBucks(Number(r.wager.payout) || 0) }), dataset: { payout: String(Number(r.wager.payout) || 0), stake: String(Number(r.wager.stake) || 0) } });
      if (r.finished && Number(r.capsuleReady) > 0) out.push({ ko: 'capsule-result', text: t('summaryCapsule'), dataset: { ready: String(Number(r.capsuleReady) || 0) } });
      return out;
    }
    function appendResultNotes(wrap, notes) {
      for (const note of notes || []) {
        const rn = el('p', 'ko-result-note', note.text);
        rn.dataset.ko = note.ko;
        if (note.dataset) for (const k of Object.keys(note.dataset)) rn.dataset[k] = String(note.dataset[k]);
        wrap.appendChild(rn);
      }
    }
    function finishAnswer(r, timedOut, afterSink) {
      if (r && !free) { levelNote = levelNoteFor(r); ballastNote = ballastNoteFor(r); }
      if (!free && r && r.finished) {
        closing = r;
        const st = statusNow();
        if (st && st.shopPending) { enterShop(st); paint(); return; }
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
      if (mode === 'sink' && sink) {
        if (!sink.startTime || !(sink.duration > 0)) return sink.targetDepth;
        const t = clamp((Date.now() - sink.startTime) / sink.duration, 0, 1);
        const e = 1 - Math.pow(1 - t, 3);
        return sink.fromDepth + (sink.targetDepth - sink.fromDepth) * e;
      }
      if (mode === 'end') {
        if (closing && typeof closing.bestDepth === 'number') return closing.bestDepth;
        return free ? freeDepth : Math.max(runDepth, st ? st.depth || 0 : 0);
      }
      if (mode === 'entry') return 0;
      if (free) return freeDepth;
      return Math.max(runDepth, st ? st.depth || 0 : 0);
    }
    function oceanSpeedInfo() {
      try {
        const GS = root.BOGameSpeedPresentation;
        if (GS && typeof GS.globalSpeed === 'function') {
          const gs = GS.globalSpeed();
          const value = Number(gs.value) > 0 ? Number(gs.value) : 1;
          const scale = Number(gs.durationScale) > 0 ? Number(gs.durationScale) : 1;
          return { value: value, scale: scale, invincible: Number(gs.invincible) > 0 ? Number(gs.invincible) : 1, display: String(gs.display || value) };
        }
      } catch (_) {}
      return { value: 1, scale: 1, invincible: 1, display: '1' };
    }
    function applyOceanSpeed() {
      if (!overlay) return;
      const sp = oceanSpeedInfo();
      const lively = livelyFactors(currentLivelyLevel);
      const dur = lively.speed >= 0.9999 ? String(sp.scale) : String(Number((sp.scale * lively.speed).toFixed(4)));
      if (overlay.style.getPropertyValue('--ko-dur') !== dur) overlay.style.setProperty('--ko-dur', dur);
      if (overlay.dataset.speed !== sp.display) overlay.dataset.speed = sp.display;
      if (overlay.dataset.livelySpeed !== lively.speed.toFixed(3)) overlay.dataset.livelySpeed = lively.speed.toFixed(3);
    }
    function stopSpeedWatch() {
      if (speedTimer !== null) { clearInterval(speedTimer); speedTimer = null; }
    }
    function startSpeedWatch() {
      stopSpeedWatch();
      if (typeof setInterval !== 'function') return;
      speedTimer = setInterval(() => { try { applyOceanSpeed(); } catch (_) {} }, 250);
    }
    function paintSceneEvent(ev) {
      if (!ocean || !ocean.sceneEvent) return;
      const box = ocean.sceneEvent.root;
      const art = ocean.sceneEvent.art;
      const info = ev && ev.type && KO.DEEP_EVENTS && KO.DEEP_EVENTS[ev.type];
      if (!ev || !ev.type || !info) {
        box.hidden = true;
        box.removeAttribute('data-event');
        art.className = 'ko-event-art';
        art.removeAttribute('aria-label');
        return;
      }
      box.hidden = false;
      box.dataset.event = ev.type;
      art.className = 'ko-event-art ko-event-art-' + ev.type;
      art.setAttribute('aria-label', tf('eventArt', { name: locName(info) || ev.type }));
    }
    function skillPurchaseSound(level) {
      const a = audio(); if (!a || typeof a.sfx !== 'function') return;
      const opts = { pitch: Math.max(0, Math.min(6, (Number(level) || 1) - 1)), intensity: .9 };
      const play = () => { try { return a.sfx('perk', opts); } catch (_) { return false; } };
      if (play() === false && typeof a.unlock === 'function') {
        try { const pending = a.unlock(); if (pending && typeof pending.then === 'function') pending.then((ok) => { if (ok) play(); }).catch(() => {}); } catch (_) {}
      }
    }
    function actSkill(nodeId) {
      const h = host();
      if (!h || typeof h.buySkill !== 'function') { skillMsg = t('skillsErr'); paint(); return; }
      try { const a = audio(); if (a && typeof a.unlock === 'function') a.unlock(); } catch (_) {}
      const r = h.buySkill(nodeId);
      if (r && r.ok === true) {
        const node = KO.SKILL_NODE_BY_ID && KO.SKILL_NODE_BY_ID[nodeId];
        skillMsg = tf('skillsBought', { name: locName(node), n: r.level });
        skillPurchaseSound(r.level);
      } else skillMsg = (r && r.reason === 'not enough KP') ? t('skillsNoKp') : t('skillsErr');
      paint();
    }
    function skillViewApi() {
      return root.BOBankrollSkillTreeView || (root.BOBankroll && root.BOBankroll.SkillTreeView) || null;
    }
    function focusKrillBranch(rootEl, branchId) {
      const view = skillViewApi();
      if (!rootEl || !view) return;
      const branch = rootEl.querySelector('.stv-branch-head[data-branch="' + branchId + '"]');
      if (!branch) return;
      const z = Number(rootEl.dataset.stvZoom) || skillZoom;
      const x = 18 - (Number(branch.dataset.stvX) || branch.offsetLeft || 0) * z;
      view.setView(rootEl, { zoom: z, panX: x, panY: 18 });
      skillZoom = z; skillPanX = x; skillPanY = 18;
    }
    function renderSkills(st) {
      if (!skillsEl) return;
      if (!skillsOpen) { skillsEl.hidden = true; skillsEl.textContent = ''; return; }
      const safe = st || {};
      const sk = safe.skills || { levels: {}, spent: 0, available: 0 };
      const levels = sk.levels || {};
      const avail = Number(sk.available) || 0;
      skillsEl.hidden = false;
      skillsEl.classList.toggle('ko-skills-fs', skillsFullscreen);
      skillsEl.textContent = '';
      const head = el('div', 'ko-collection-head');
      head.appendChild(el('h3', 'ko-title', t('skillsTitle')));
      { const sh = panelShieldChip(st); if (sh) head.appendChild(sh); }
      const close = button('×', 'skills-close', 'ko-icon-btn', () => { skillsOpen = false; skillsFullscreen = false; skillMsg = ''; paint(); });
      close.setAttribute('aria-label', t('skillsClose'));
      head.appendChild(close);
      skillsEl.appendChild(head);
      const summary = el('div', 'ko-skill-summary');
      summary.appendChild(el('span', 'ko-skill-avail', tf('skillsAvailable', { n: num(avail) })));
      summary.appendChild(el('span', 'ko-skill-spent', tf('skillsSpent', { n: num(Number(sk.spent) || 0) })));
      const respec = button(tf('skillsRespec', { n: num(Number(sk.spent) || 0) }), 'skills-respec', 'ko-btn ko-skill-respec', () => {
        const h = host();
        if (!h || typeof h.respecSkills !== 'function') { skillMsg = t('skillsErr'); paint(); return; }
        const r = h.respecSkills();
        skillMsg = (r && r.ok === true) ? tf('skillsRespecDone', { n: num(Number(r.refunded) || 0) }) : t('skillsErr');
        skillSelected = '';
        paint();
      });
      respec.dataset.ko = 'skills-respec';
      summary.appendChild(respec);
      skillsEl.appendChild(summary);
      if (skillMsg) {
        const msg = el('p', 'ko-skill-msg', skillMsg);
        msg.dataset.ko = 'skills-msg';
        skillsEl.appendChild(msg);
      }
      const tabs = el('div', 'ko-entry-tabs ko-skill-tabs');
      for (const b of (KO.SKILL_BRANCHES || [])) {
        const tab = button(locName(b), 'skill-branch', 'ko-tab' + (skillBranch === b.id ? ' ko-tab-on' : ''), () => { skillBranch = b.id; skillSelected = ''; skillFocusPending = true; paint(); });
        tab.dataset.branch = b.id;
        tab.setAttribute('aria-pressed', skillBranch === b.id ? 'true' : 'false');
        tabs.appendChild(tab);
      }
      skillsEl.appendChild(tabs);
      const body = el('div', 'ko-collection-body ko-skills-body');
      const view = skillViewApi();
      if (!view) {
        body.appendChild(el('p', 'ko-soft', t('skillsErr')));
        skillsEl.appendChild(body);
        return;
      }
      const glyphs = { depth: '≋', fortune: '◆', instinct: '✦', charm: '♥' };
      const tiers = KO.SKILL_TIERS || [];
      const tierLine = tiers.length ? (locName(tiers[0]) + ' → ' + locName(tiers[tiers.length - 1])) : '';
      const branches = (KO.SKILL_BRANCHES || []).map((b) => {
        const nodes = [];
        for (let tier = 1; tier <= 6; tier += 1) {
          for (let col = 1; col <= 5; col += 1) {
            const id = b.id + '-t' + tier + '-c' + col;
            const node = (KO.SKILL_NODE_BY_ID || {})[id];
            if (!node) continue;
            const lv = Number(levels[id]) || 0;
            const prereq = KO.skillPrereqMet(node, levels);
            const max = lv >= node.maxLevel;
            const cost = max ? 0 : KO.skillCost(node.id, lv + 1);
            const state = max ? 'max' : lv > 0 ? 'owned' : (prereq && avail >= cost ? 'available' : 'locked');
            const actionText = max ? t('skillsMax') : tf('skillsCost', { n: num(cost) });
            const title = state === 'locked' && !prereq ? t('skillsPrereq') : (locName(node) + ' — ' + locDesc(node) + ' · ' + actionText);
            const short = !max && prereq && avail < cost;
            let detailStatus, buyLabel, buyDisabled;
            if (max) { detailStatus = t('skillsMax'); buyLabel = t('skillsMax'); buyDisabled = true; }
            else if (!prereq) { detailStatus = t('skillsPrereq'); buyLabel = t('skillsLocked'); buyDisabled = true; }
            else if (short) { detailStatus = t('skillsNoKp') + ' · ' + tf('skillsCost', { n: num(Math.max(0, cost - avail)) }); buyLabel = t('skillsBuy') + ' · ' + actionText; buyDisabled = false; }
            else { detailStatus = actionText; buyLabel = t('skillsBuy') + ' · ' + actionText; buyDisabled = false; }
            nodes.push({
              id: node.id, tier: node.tier, col: node.col, prereq: node.tier > 1 ? (node.branch + '-t' + (node.tier - 1) + '-c' + node.col) : null, name: locName(node), desc: locDesc(node),
              level: lv, maxLevel: node.maxLevel, state: state === 'max' ? 'maxed' : state, stateAttr: state,
              extraClass: 'ko-skill-node ko-skill-' + state, glyph: glyphs[b.id] || '◆',
              actionText, title, detailStatus, detailLevel: tf('skillsLevel', { n: lv, max: node.maxLevel }), buyLabel, buyDisabled,
              dataKo: 'skill-node', dataset: { id: node.id, cost: String(cost) }
            });
          }
        }
        return {
          id: b.id, name: locName(b), desc: tierLine, color: b.id, nodes,
          totalOwned: nodes.reduce((sum, n) => sum + n.level, 0),
          totalMax: nodes.reduce((sum, n) => sum + n.maxLevel, 0)
        };
      });
      const html = view.render({
        id: 'krill-skill', actionPrefix: '', nodeAction: '', selected: skillSelected, branches, cols: 5, rows: 6,
        zoom: skillZoom, pan: { x: skillPanX, y: skillPanY }, fullscreen: skillsFullscreen,
        ui: {
          zoomIn: t('skillsZoomIn'), zoomOut: t('skillsZoomOut'), zoomReset: t('skillsZoomReset'),
          fullscreen: t('skillsFullscreen'), exitFullscreen: t('skillsExitFullscreen'),
          backToPanel: t('skillsBackToPanel'), points: t('skillsPoints'),
          emptyHint: t('skillsSelectHint'), tier: t('skillsTier'), level: 'Lv'
        },
        toolbarLabel: t('skillsTreeControls'),
        headerHtml: '<div class="stv-head stv-head-slim"></div>',
        rootAttrs: 'data-ko="skills-tree" data-ko-branch="' + skillBranch + '"'
      });
      body.innerHTML = html;
      skillsEl.appendChild(body);
      const rootEl = body.querySelector('[data-skill-tree]');
      if (!rootEl) return;
      view.enhance(rootEl, { onViewChange: (change) => { skillZoom = change.zoom; skillPanX = change.panX; skillPanY = change.panY; }, onSelect: (id) => { skillSelected = id; } });
      rootEl.addEventListener('click', (ev) => {
        const buyBtn = ev.target && ev.target.closest ? ev.target.closest('[data-stv-buy]') : null;
        if (buyBtn) {
          if (!buyBtn.disabled && buyBtn.dataset.stvBuy) actSkill(buyBtn.dataset.stvBuy);
          return;
        }
        const actionBtn = ev.target && ev.target.closest ? ev.target.closest('[data-stv-action]') : null;
        if (actionBtn) {
          const action = actionBtn.dataset.stvAction;
          if (action === 'fullscreen') { skillsFullscreen = true; paint(); }
          else if (action === 'fullscreen-close') { skillsFullscreen = false; paint(); }
          else view.action(rootEl, action);
          return;
        }
      });
      if (skillFocusPending) {
        skillFocusPending = false;
        focusKrillBranch(rootEl, skillBranch);
      }
    }
    function renderCodex(st) {
      if (!codexEl) return;
      if (!codexOpen) { codexEl.hidden = true; codexEl.textContent = ''; return; }
      const safe = st || {};
      codexEl.hidden = false;
      codexEl.textContent = '';
      const head = el('div', 'ko-collection-head');
      head.appendChild(el('h3', 'ko-title', t('codexTitle')));
      { const sh = panelShieldChip(st); if (sh) head.appendChild(sh); }
      const close = button('×', 'codex-close', 'ko-icon-btn', () => { codexOpen = false; paint(); });
      close.setAttribute('aria-label', t('codexClose'));
      head.appendChild(close);
      codexEl.appendChild(head);
      const body = el('div', 'ko-collection-body ko-codex-body');
      const featured = (KO.PATTERN_BY_ID || {})[safe.patternOfDay];
      if (featured) body.appendChild(el('p', 'ko-codex-featured', tf('codexFeatured', { name: locName(featured) })));
      body.appendChild(el('p', 'ko-soft', t('codexBonus')));
      if (!safe.patternBonusActive) body.appendChild(el('p', 'ko-soft ko-codex-locked', t('codexLocked')));
      for (const p of (KO.PATTERNS || [])) {
        const row = el('div', 'ko-codex-row' + (safe.patternOfDay === p.id ? ' ko-codex-on' : ''));
        row.dataset.ko = 'pattern-row';
        row.dataset.id = p.id;
        row.appendChild(el('b', 'ko-codex-name', locName(p)));
        row.appendChild(el('span', 'ko-codex-tell', t('codexTell') + ': ' + locPack(p.tell)));
        row.appendChild(el('span', 'ko-codex-desc', locDesc(p)));
        body.appendChild(row);
      }
      body.appendChild(el('h4', 'ko-codex-h', t('codexZones')));
      const best = Number(safe.lifetime && safe.lifetime.best) || 0;
      for (const z of (KO.ZONES || [])) {
        const locked = best < z.min;
        const row = el('div', 'ko-codex-row ko-zone-row' + (locked ? ' ko-codex-locked' : '') + (safe.zone && safe.zone.id === z.id ? ' ko-codex-on' : ''));
        row.dataset.ko = 'zone-row';
        row.dataset.id = z.id;
        row.dataset.locked = locked ? 'true' : 'false';
        row.appendChild(el('b', 'ko-codex-name', locName(z)));
        row.appendChild(el('span', 'ko-codex-range', num(z.min) + '–' + num(z.max) + ' m'));
        row.appendChild(el('span', 'ko-codex-desc', locDesc(z)));
        const hz = z.hazard ? (KO.HAZARD_BY_ID || {})[z.hazard] : null;
        row.appendChild(el('span', 'ko-codex-hazard', t('codexHazard') + ': ' + (hz ? locName(hz) + ' — ' + locDesc(hz) : t('codexNone'))));
        const zp = KO.zonePromptFor ? KO.zonePromptFor(z.id, safe.today) : null;
        const zpObj = zp && KO.promptById ? KO.promptById(zp) : null;
        row.appendChild(el('span', 'ko-codex-prompt', t('codexPrompt') + ': ' + (zpObj ? KO.label(zpObj, short()) : (zp || '—'))));
        if (locked) row.appendChild(el('span', 'ko-codex-lockline', tf('codexZoneLocked', { n: num(z.min) })));
        body.appendChild(row);
      }
      codexEl.appendChild(body);
    }
    function renderScenes(st) {
      if (!scenesEl) return;
      if (!scenesOpen) { scenesEl.hidden = true; scenesEl.textContent = ''; return; }
      const safe = st || {};
      scenesEl.hidden = false;
      scenesEl.textContent = '';
      const head = el('div', 'ko-collection-head');
      head.appendChild(el('h3', 'ko-title', t('scenesTitle')));
      { const sh = panelShieldChip(st); if (sh) head.appendChild(sh); }
      const close = button('×', 'scenes-close', 'ko-icon-btn', () => { scenesOpen = false; sceneMsg = ''; paint(); });
      close.setAttribute('aria-label', t('scenesClose'));
      head.appendChild(close);
      scenesEl.appendChild(head);
      if (sceneMsg) {
        const msg = el('p', 'ko-skill-msg', sceneMsg);
        msg.dataset.ko = 'scenes-msg';
        scenesEl.appendChild(msg);
      }
      const body = el('div', 'ko-collection-body ko-scenes-body');
      const useScene = (id) => {
        const h = host();
        if (!h || typeof h.selectScene !== 'function') { sceneMsg = t('skillsErr'); paint(); return; }
        const r = h.selectScene(id);
        sceneMsg = (r && r.ok === true) ? '' : t('scenesLockedSkill');
        paint();
      };
      const autoRow = el('div', 'ko-codex-row' + (safe.sceneSelected === 'auto' ? ' ko-codex-on' : ''));
      autoRow.dataset.ko = 'scene-row';
      autoRow.dataset.id = 'auto';
      autoRow.appendChild(el('b', 'ko-codex-name', t('scenesAuto')));
      const autoBtn = button(t('scenesUse'), 'scene-use', 'ko-btn ko-scene-use', () => useScene('auto'));
      autoBtn.dataset.id = 'auto';
      autoRow.appendChild(autoBtn);
      body.appendChild(autoRow);
      for (const sc of (KO.SCENES || [])) {
        const row = el('div', 'ko-codex-row' + (safe.sceneSelected === sc.id ? ' ko-codex-on' : ''));
        row.dataset.ko = 'scene-row';
        row.dataset.id = sc.id;
        row.appendChild(el('b', 'ko-codex-name', locName(sc)));
        row.appendChild(el('span', 'ko-codex-desc', locDesc(sc)));
        const unlocked = safe.scenes && safe.scenes.find ? safe.scenes.find((x) => x.id === sc.id) : null;
        if (!unlocked || !unlocked.unlocked) row.appendChild(el('span', 'ko-codex-lockline', sc.unlock.kind === 'depth' ? tf('scenesLockedDepth', { n: num(sc.unlock.depth) }) : t('scenesLockedSkill')));
        const use = button(t('scenesUse'), 'scene-use', 'ko-btn ko-scene-use', () => useScene(sc.id));
        use.dataset.id = sc.id;
        use.disabled = !(unlocked && unlocked.unlocked);
        row.appendChild(use);
        body.appendChild(row);
      }
      scenesEl.appendChild(body);
    }
    function centerScrollSnapshot() {
      if (!centerEl) return [];
      const out = [];
      const counts = new Map();
      const nodes = [centerEl].concat(Array.prototype.slice.call(centerEl.querySelectorAll('*')));
      for (const n of nodes) {
        let top = 0, left = 0;
        try { top = n.scrollTop || 0; left = n.scrollLeft || 0; } catch (_) { continue; }
        if (!top && !left) continue;
        let key;
        if (n === centerEl) key = 'center';
        else if (n.dataset && n.dataset.ko) key = 'ko:' + n.dataset.ko;
        else key = 'cls:' + (typeof n.className === 'string' ? n.className : '') + '|' + n.tagName;
        const occ = counts.get(key) || 0;
        counts.set(key, occ + 1);
        out.push({ key, occ, top, left });
      }
      return out;
    }
    function restoreCenterScroll(saved) {
      if (!centerEl || !saved || !saved.length) return;
      const counts = new Map();
      const nodes = [centerEl].concat(Array.prototype.slice.call(centerEl.querySelectorAll('*')));
      for (const n of nodes) {
        let key;
        if (n === centerEl) key = 'center';
        else if (n.dataset && n.dataset.ko) key = 'ko:' + n.dataset.ko;
        else key = 'cls:' + (typeof n.className === 'string' ? n.className : '') + '|' + n.tagName;
        const occ = counts.get(key) || 0;
        counts.set(key, occ + 1);
        for (const s of saved) {
          if (s.key === key && s.occ === occ) {
            try { n.scrollTop = s.top; n.scrollLeft = s.left; } catch (_) {}
          }
        }
      }
    }
    function paint() {
      if (!overlay) return;
      overlay.classList.remove('ko-boss-pulse');
      const st = statusNow();
      if (!st && mode !== 'entry') { mode = 'entry'; current = null; clockStarted = false; stopClock(); stopSink(); stopVerdict(); verdict = null; }
      const safe = st || { prompts: [], answered: 0, dayPrompts: KO.DAY_PROMPTS, remaining: 0, depth: 0, gems: 0, bucks: 0, xp: 0, level: 1, kp: 0, next: null, levels: KO.LEVELS, buffs: {}, skins: { owned: [], equipped: 'krill' }, accessories: { owned: [], equipped: 'none' }, trails: { owned: [], equipped: 'none' }, timerMs: KO.TIMER_MS, divesToday: 0, dive: 1 };
      const depth = depthForPaint(st || safe);
      currentDepth = depth;
      syncDeepOcean((st || safe).level || 1);
      paintSea(depth, st || safe);
      applyOceanSpeed();
      paintSceneKrill(st || safe);
      paintSceneEvent(lastEvent);
      paintTopbar(st || safe, depth);
      paintGolden(st || safe);
      paintPetRide();
      paintFaucetCorner(st || safe);
      paintMascot(st || safe);
      paintRuler(depth);
      paintNarr(depth);
      const savedScroll = centerEl ? centerScrollSnapshot() : [];
      let askDraft = null;
      if (mode === 'ask' && current && centerEl) {
        const oldInput = centerEl.querySelector('[data-ko="input"]');
        const oldCard = centerEl.querySelector('[data-ko="ask"]');
        if (oldInput && oldCard) {
          askDraft = {
            prompt: oldCard.dataset.prompt || '',
            value: oldInput.value,
            focused: document.activeElement === oldInput,
            start: (typeof oldInput.selectionStart === 'number') ? oldInput.selectionStart : null,
            end: (typeof oldInput.selectionEnd === 'number') ? oldInput.selectionEnd : null,
            dir: oldInput.selectionDirection || 'none'
          };
        }
      }
      if (centerEl) {
        if (mode === 'sink' && sink) {
          centerEl.textContent = '';
        } else {
          centerEl.textContent = '';
          if (mode === 'entry') centerEl.appendChild(entryView(safe));
          else if (mode === 'ask' && current) centerEl.appendChild(askView(safe));
          else if (mode === 'verdict') centerEl.appendChild(verdictView());
          else if (mode === 'shop') centerEl.appendChild(shopView(safe));
          else if (mode === 'end') centerEl.appendChild(endView(safe));
          else if (mode === 'ask' && !current) { mode = 'entry'; centerEl.appendChild(entryView(safe)); }
          if (savedScroll.length) restoreCenterScroll(savedScroll);
          if (askDraft) {
            const newInput = centerEl.querySelector('[data-ko="input"]');
            const newCard = centerEl.querySelector('[data-ko="ask"]');
            if (newInput && newCard && (newCard.dataset.prompt || '') === askDraft.prompt && newInput.value !== askDraft.value) newInput.value = askDraft.value;
          }
        }
      }
      renderDrawer(st || safe);
      renderCollection(st || safe);
      renderSkills(st || safe);
      renderCodex(st || safe);
      renderScenes(st || safe);
      applyMusic(depth);
      layout();
      syncKrillionVisibility();
      if (savedScroll.length) restoreCenterScroll(savedScroll);
      paintPills();
      if (mode === 'ask' && current && (free || clockStarted)) {
        if (clockStarted) paintClock();
        focusInput();
      }
      if (askDraft) {
        const newInput = centerEl ? centerEl.querySelector('[data-ko="input"]') : null;
        const newCard = centerEl ? centerEl.querySelector('[data-ko="ask"]') : null;
        if (newInput && newCard && (newCard.dataset.prompt || '') === askDraft.prompt) {
          if (askDraft.focused) { try { newInput.focus(); } catch (_) {} }
          if (askDraft.start !== null) {
            try { newInput.setSelectionRange(askDraft.start, askDraft.end !== null ? askDraft.end : askDraft.start, askDraft.dir || 'none'); } catch (_) {}
          }
        }
      }
    }
    let goldenWasOn = false;
    function paintGolden(st) {
      const on = !!(st && st.goldenDive === true);
      if (overlay) overlay.dataset.golden = on ? 'true' : 'false';
      if (topbarRefs && topbarRefs.golden) topbarRefs.golden.hidden = !on;
      if (mascotEl) mascotEl.classList.toggle('ko-mascot-golden', on);
      if (on && !goldenWasOn) { try { playDiveCue('jackpot', { ratio: depthRatio(currentDepth) }); } catch (_) {} }
      goldenWasOn = on;
    }
    function paintNarr(depth) {
      if (!ocean || !ocean.narr) return;
      const show = mode === 'sink' || (mode === 'verdict' && verdict && verdict.correct === true);
      ocean.narr.hidden = !show;
      if (!show) {
        ocean.narr.textContent = '';
        ocean.narr.dataset.depth = '';
        return;
      }
      ocean.narr.textContent = sinkNarrative(depth);
      ocean.narr.dataset.depth = String(Math.round(depth));
    }

    /* --- open / close ------------------------------------------------------- */
    function syncViewport() {
      if (!overlay) return;
      try { window.scrollTo(0, 0); } catch (_) {}
      const vv = (typeof window !== 'undefined') ? window.visualViewport : null;
      const vw = (vv && vv.width > 0) ? Math.round(vv.width) : ((window && window.innerWidth) || 0);
      const vh = (vv && vv.height > 0) ? Math.round(vv.height) : ((window && window.innerHeight) || 0);
      const vt = (vv && typeof vv.offsetTop === 'number') ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      if (vw > 0) overlay.style.setProperty('--ko-vv-width', vw + 'px');
      if (vh > 0) overlay.style.setProperty('--ko-vv-height', vh + 'px');
      overlay.style.setProperty('--ko-vv-top', vt + 'px');
    }
    function onViewportChange() {
      if (!overlay) return;
      syncViewport();
      scheduleLayout();
    }
    function onResize() {
      if (!overlay) return;
      syncViewport();
      paintSea(currentDepth, statusNow() || undefined);
      const stResize = statusNow();
      if (stResize) paintSceneKrill(stResize);
      scheduleLayout();
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        if (skillsOpen) { skillsOpen = false; skillsFullscreen = false; skillMsg = ''; paint(); }
        else if (codexOpen) { codexOpen = false; paint(); }
        else if (scenesOpen) { scenesOpen = false; sceneMsg = ''; paint(); }
        else if (collectionOpen) { collectionOpen = false; collectionPreview = null; collectionFilter = 'all'; collectionOwnedOnly = false; collectionSort = 'catalog'; collectionSearch = ''; paint(); }
        else if (drawerOpen) { drawerOpen = false; paint(); }
        else dispose();
      }
    }
    function dispose() {
      stopClock(); stopSink(); stopVerdict(); stopSpeedWatch(); stopInterestWatch(); clearWakeAnim();
      clearAchievementToast();
      if (toastTimer !== null) { clearTimeout(toastTimer); toastTimer = null; }
      if (comboBreakTimer !== null) { clearTimeout(comboBreakTimer); comboBreakTimer = null; }
      if (layoutRaf !== null) { const cancel = root.cancelAnimationFrame || clearTimeout; try { cancel(layoutRaf); } catch (_) {} layoutRaf = null; }
      if (resizeObserver) { try { resizeObserver.disconnect(); } catch (_) {} resizeObserver = null; }
      if (typeof window !== 'undefined') {
        try { window.removeEventListener('resize', onResize); } catch (_) {}
        try {
          if (window.visualViewport) {
            window.visualViewport.removeEventListener('resize', onViewportChange);
            window.visualViewport.removeEventListener('scroll', onViewportChange);
          }
        } catch (_) {}
      }
      if (overlay) {
        try { document.removeEventListener('keydown', onKey); } catch (_) {}
        try { document.removeEventListener('pointerdown', onAnyInput, true); } catch (_) {}
        try { document.removeEventListener('keydown', onAnyInput, true); } catch (_) {}
        try { document.removeEventListener('touchstart', onAnyInput, true); } catch (_) {}
        try { document.removeEventListener('wheel', onAnyInput, true); } catch (_) {}
      }
      restoreAudio();
      const had = !!overlay;
      if (overlay) { try { overlay.remove(); } catch (_) {} }
      overlay = null; panel = null; centerEl = null; rulerEl = null; rulerRefs = null; drawerEl = null; toastEl = null; topbarRefs = null; ocean = null; faucetCornerEl = null; petRideEl = null; mascotEl = null; achToastEl = null; collectionEl = null; skillsEl = null; codexEl = null; scenesEl = null;
      seaCache.depth = null; seaCache.murk = null; seaCache.world = null; seaCache.topVh = null;
      seaCache.bands = []; seaCache.vars = {}; seaCache.classes = {}; seaCache.paused = {};
      rulerLastDepth = null;
      current = null; queue = []; qpos = 0; closing = null; oops = null; levelNote = null; ballastNote = null; duplicateMsg = null; duplicateSeen = 0;
      refusedMsg = null; verdict = null; air = 3; divePrompts = []; diveAnswered = {};
      clearShopCache();
      sceneLevelPrev = null;
      if (sceneLevelPopTimer !== null) { clearTimeout(sceneLevelPopTimer); sceneLevelPopTimer = null; }
      kpFxCleanup(false);
      topbarLevelPrev = null;
      if (topbarLevelPopTimer !== null) { clearTimeout(topbarLevelPopTimer); topbarLevelPopTimer = null; }
      topbarDepthPrev = null; topbarStreakPrev = null;
      if (topbarDepthPopTimer !== null) { clearTimeout(topbarDepthPopTimer); topbarDepthPopTimer = null; }
      if (topbarStreakPopTimer !== null) { clearTimeout(topbarStreakPopTimer); topbarStreakPopTimer = null; }
      asleepNow = false; lastInputAt = 0;
      clockStarted = false; accepted = new Set(); runAnswers = []; runDepth = 0; freeDepth = 0; freeCount = 0; sink = null; drawerOpen = false;
      free = false; mode = 'entry'; promptNo = 1; currentDepth = 0; lastShare = ''; lastReport = '';
      collectionOpen = false; collectionFilter = 'all'; collectionOwnedOnly = false; collectionPreview = null; collectionSort = 'catalog'; collectionSearch = ''; lastEvent = null;
      skillsOpen = false; skillBranch = 'depth'; skillSelected = ''; skillMsg = ''; skillsFullscreen = false; skillZoom = 0.6; skillPanX = 0; skillPanY = 0; skillFocusPending = false; codexOpen = false; scenesOpen = false; sceneMsg = ''; dailyMsg = ''; missionMsg = '';
      if (document.documentElement) document.documentElement.classList.remove('ko-dive-open');
      if (document.body) document.body.classList.remove('ko-dive-open');
      if (document.body) document.body.classList.remove('ko-hud-shown');
      if (document.body) document.body.classList.remove('ko-card-boost');
      try { window.scrollTo(0, prevScroll || 0); } catch (_) {}
      if (had) { try { window.BOWorldMap?.resumeScene?.(); } catch (_) {} }
    }
    function open() {
      if (overlay) { dispose(); return false; }
      if (!diveUnlocked()) { showDiveGateToast(); return false; }
      if (!statusNow()) return false;
      ensureStyle();
      diveAudioSession += 1;
      resetDiveAudioStats();
      overlay = el('div', 'ko-overlay');
      overlay.id = 'krillion-dive';
      overlay.dataset.ko = 'overlay';
      overlay.dataset.depth = '0';
      overlay.dataset.murk = '0.000';
      overlay.style.zIndex = String(DIVE_Z);
      overlay.style.setProperty('--ko-hud-bottom', '0px');
      overlay.style.setProperty('--ko-ruler-top', '120px');
      seaCache.depth = null; seaCache.murk = null; seaCache.world = null; seaCache.topVh = null;
      seaCache.bands = []; seaCache.vars = {}; seaCache.classes = {}; seaCache.paused = {};
      rulerLastDepth = null;
      buildOcean();
      buildStage();
      collectionOpen = false; collectionFilter = 'all'; collectionOwnedOnly = false; collectionPreview = null; collectionSort = 'catalog'; collectionSearch = ''; lastEvent = null; clearAchievementToast();
      document.body.appendChild(overlay);
      hudShown = HUD_ABOVE_DIVE || readHudPref();
      document.body.classList.add('ko-dive-open');
      if (document.documentElement) document.documentElement.classList.add('ko-dive-open');
      syncViewport();
      applyHudVisibility();
      applyOceanSpeed();
      startSpeedWatch();
      try { window.BOWorldMap?.suspendScene?.(); } catch (_) {}
      try { prevScroll = window.scrollY || 0; window.scrollTo(0, 0); } catch (_) {}
      initAudio();
      mode = 'entry'; free = false; current = null; queue = []; qpos = 0;
      accepted = new Set(); runAnswers = []; runDepth = 0; freeDepth = 0; freeCount = 0; closing = null;
      drawerOpen = false; duplicateMsg = null; duplicateSeen = 0; clockStarted = false;
      refusedMsg = null; verdict = null; air = airMax; divePrompts = []; diveAnswered = {};
      clearShopCache();
      sceneLevelPrev = null;
      if (sceneLevelPopTimer !== null) { clearTimeout(sceneLevelPopTimer); sceneLevelPopTimer = null; }
      kpFxCleanup(false);
      topbarLevelPrev = null;
      if (topbarLevelPopTimer !== null) { clearTimeout(topbarLevelPopTimer); topbarLevelPopTimer = null; }
      topbarDepthPrev = null; topbarStreakPrev = null;
      if (topbarDepthPopTimer !== null) { clearTimeout(topbarDepthPopTimer); topbarDepthPopTimer = null; }
      if (topbarStreakPopTimer !== null) { clearTimeout(topbarStreakPopTimer); topbarStreakPopTimer = null; }
      missionMsg = '';
      clearWakeAnim();
      asleepNow = false; lastInputAt = Date.now();
      document.addEventListener('keydown', onKey);
      document.addEventListener('pointerdown', onAnyInput, true);
      document.addEventListener('keydown', onAnyInput, true);
      document.addEventListener('touchstart', onAnyInput, true);
      document.addEventListener('wheel', onAnyInput, true);
      if (typeof window !== 'undefined') {
        window.addEventListener('resize', onResize);
        try {
          if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', onViewportChange);
            window.visualViewport.addEventListener('scroll', onViewportChange);
          }
        } catch (_) {}
      }
      if (typeof ResizeObserver === 'function') {
        try {
          resizeObserver = new ResizeObserver(() => scheduleLayout());
          for (const sel of ['#level-hud', '.topbar', '#rank-hud']) {
            const node = document.querySelector(sel);
            if (node) resizeObserver.observe(node);
          }
        } catch (_) { resizeObserver = null; }
      }
      const st0 = statusNow();
      const closed0 = !!st0 && ((st0.answered || 0) >= (st0.dayPrompts || 0) || st0.remaining <= 0);
      paint();
      if (st0 && st0.shopPending) { closing = null; enterShop(st0); paint(); }
      else if (!closed0) startDay();
      playDiveCue('splash', { ratio: depthRatio(currentDepth) });
      startInterestWatch();
      return true;
    }

    return Object.freeze({
      UNLOCK_LEVEL: DIVE_UNLOCK_LEVEL, unlocked: diveUnlocked,
      open: open,
      close: dispose,
      isOpen: () => !!overlay,
      inspect: () => {
        const st = statusNow();
        const ast = audioStatus();
        return {
          open: !!overlay, mode: mode, free: free === true, diveMode: st ? st.mode : 'legacy',
          prompt: current ? current.id : null, index: qpos,
          depth: st ? st.depth : 0, gems: st ? st.gems : 0, bucks: st ? st.bucks : 0, xp: st ? st.xp : 0,
          remaining: st ? st.remaining : 0,
          dive: st ? (st.dive || 1) : 1,
          divesToday: st ? (st.divesToday || 0) : 0,
          divePrompts: divePrompts.map((p) => p.id),
          level: st ? st.level : 1, kp: st ? st.kp : 0,
          interestLine: st && st.interestUnlocked && st.interestActive === true ? (st.asleep === true ? t('interestPaused') : interestLineText(st)) : '',
          interestRateUnits: st ? (st.interestRateUnits || 0) : 0, interestIntervalMs: st ? (st.interestIntervalMs || 0) : 0,
          dayPrompts: st ? st.dayPrompts : KO.DAY_PROMPTS, timerMs: st ? st.timerMs : KO.TIMER_MS,
          depthMurk: overlay ? Number(overlay.dataset.murk || 0) : 0,
          depthShown: Math.round(currentDepth),
          krillTopVh: Number(currentKrillTopVh.toFixed(2)),
          krillRatio: Number(depthRatio(currentDepth).toFixed(4)),
          clockStarted: clockStarted === true,
          clockLeft: clockEnd ? Math.max(0, Math.ceil((clockEnd - Date.now()) / 1000)) : 0,
          duplicate: duplicateMsg ? String(duplicateMsg) : null,
          duplicateSeen: duplicateSeen,
          refused: refusedMsg ? String(refusedMsg) : null,
          verdict: verdict ? { timedOut: verdict.timedOut === true, correct: verdict.correct === true, tier: verdict.tier || null, depth: verdict.depth || 0, pts: verdict.pts || 0, interest: verdict.interest || 0, cashInterest: verdict.cashInterest || 0, treasureBucks: verdict.treasureBucks || 0, perfectBucks: verdict.perfectBucks || 0, finished: verdict.finished === true, airDrop: verdict.airDrop || 0 } : null,
          sinking: mode === 'sink' && !!sink,
          sinkFrom: sink ? sink.fromDepth : null,
          sinkTarget: sink ? sink.targetDepth : null,
          sinkDurationMs: sink ? Math.round(sink.duration) : 0,
          hudAboveDive: HUD_ABOVE_DIVE,
          hudVisible: hudShown === true,
          hudToggle: !!(topbarRefs && topbarRefs.hudBtn),
          interest: runAnswers.reduce((a, x) => a + (Number(x.interest) || 0), 0),
          air: air, airMax: airMax, airPct: airPct(),
          promptNo: promptNo,
          runDepth: free ? freeDepth : runDepth,
          rankTier: st ? (st.rankTier || 1) : 1,
          rankMult: st ? (st.rankMult || 1) : 1,
          critChancePct: st ? (st.critChancePct || 0) : 0,
          vouchers: st && Array.isArray(st.vouchers) ? st.vouchers.slice() : [],
          jokers: st && Array.isArray(st.jokers) ? st.jokers.slice() : [],
          shopSeen: st && Array.isArray(st.shopSeen) ? st.shopSeen.slice() : [],
          shopUnlocked: !!(st && st.shopUnlocked),
          shopPending: !!(st && st.shopPending),
          shopMilestone: st ? (st.shopMilestone || 0) : 0,
          shopOffers: st && Array.isArray(st.shopOffers) ? st.shopOffers.map((o) => ({ kind: o.kind, id: o.id, name: o.name, desc: o.desc, price: o.price, rarity: o.rarity, level: o.level, levelMult: o.levelMult, basePrice: o.basePrice })) : [],
          shopCache: shopOffersCache ? shopOffersCache.map((o) => ({ kind: o.kind, id: o.id, name: o.name, desc: o.desc, price: o.price, rarity: o.rarity, level: o.level, levelMult: o.levelMult, basePrice: o.basePrice })) : null,
          shopCacheMilestone: shopMilestoneOpen,
          shopPrices: st && st.shopPrices ? st.shopPrices : { voucher: KO.SHOP_PRICE, joker: KO.SHOP_PRICE, sell: KO.SELL_PRICE, maxJokers: KO.MAX_JOKERS },
          faucetReady: !!(st && st.faucetReady),
          faucetCornerReady: !!(st && st.faucetCornerReady),
          detailedOcean: !!(st && Array.isArray(st.jokers) && st.jokers.includes('detailed-ocean')),
          detailCritters: overlay ? Number(overlay.dataset.detailCritters || 0) : 0,
          faucetCornerShown: !!(faucetCornerEl && !faucetCornerEl.hidden),
          answers: runAnswers.map((a) => ({ promptId: a.promptId, text: a.text, timedOut: a.timedOut, correct: a.correct, depth: a.depth, rarity: a.rarity, weird: a.weird, weirdScore: a.weirdScore, weirdBand: a.weirdBand, crit: a.crit === true, ballast: a.ballast, airGain: a.airGain || 0, interest: a.interest || 0, cashInterest: a.cashInterest || 0, treasureBucks: a.treasureBucks || 0, treasures: Array.isArray(a.treasures) ? a.treasures.slice() : [], perfectBucks: a.perfectBucks || 0 })),
          divePack2: st && st.divePack2 ? st.divePack2 : null,
          deeperAvailable: !!(st && st.deeperAvailable),
          closing: closing ? { finished: closing.finished === true, bestDepth: closing.bestDepth, totalXp: closing.totalXp, gems: closing.gems, crit: closing.crit === true, bucks: closing.bucks || 0, bucksBase: closing.bucksBase || 0, bucksInterest: closing.bucksInterest || 0, cashInterest: closing.cashInterest || 0, treasureBucks: closing.treasureBucks || 0, treasures: Array.isArray(closing.treasures) ? closing.treasures.slice() : [], perfectBucks: closing.perfectBucks || 0, bucksBalance: closing.bucksBalance || 0, bucksGills: closing.bucksGills || 0, treaoceanBucks: closing.treaoceanBucks || 0, seepingCoins: closing.seepingCoins || 0, coins: closing.coins || 0, once: closing.once === true, onceXp: closing.onceXp || 0, onceGems: closing.onceGems || 0, onceBucks: closing.onceBucks || 0, onceCoins: closing.onceCoins || 0, faucetCutMs: closing.faucetCutMs || 0, critChancePct: closing.critChancePct || 0, gemsDepth: closing.gemsDepth || 0, levelUp: closing.levelUp === true, levelAfter: closing.levelAfter || null, unlocked: Array.isArray(closing.unlocked) ? closing.unlocked.slice() : [] } : null,
          levelNote: levelNote || null,
          ballastNote: ballastNote || null,
          drawerOpen: drawerOpen === true,
          soundOn: diveSoundOn === true,
          musicFactor: musicFactor,
          musicDepthScale: lastMusicScale,
          audio: ast ? { musicEnabled: ast.musicEnabled, fxEnabled: ast.fxEnabled, muted: ast.muted, musicDepthScale: ast.musicDepthScale, musicBusGain: ast.musicBusGain, scene: ast.scene, playingMusic: ast.playingMusic, externalMusicActive: ast.externalMusicActive === true } : null,
          ambience: { mode: ambienceMode, external: ambienceExternal === true, available: (ambienceMode === 'deep' ? deepOceanAvailable : ambienceAvailable) === true, blocks: ambienceBlocks, blockMs: AMBIENCE_BLOCK_MS, fadeS: AMBIENCE_FADE_S, src: activeAmbienceSource(), deep: ambienceMode === 'deep', deepSrc: deepOceanSource(), legacySrc: ambienceSource(), playing: !!(activeAmbienceEl() && activeAmbienceEl().paused === false) },
          diveAudio: {
            allowed: diveAudioPermitted(),
            contextCreated: !!diveAudioCtx,
            contextState: diveAudioCtx ? diveAudioCtx.state : 'none',
            contexts: diveAudioStats.created,
            failed: diveAudioFailed === true,
            splash: diveAudioStats.splash,
            answer: diveAudioStats.answer,
            descent: diveAudioStats.descent,
            pearly: diveAudioStats.pearly,
            crit: diveAudioStats.crit,
            supercrit: diveAudioStats.supercrit,
            oceanic: diveAudioStats.oceanic,
            bubbles: diveAudioStats.bubbles,
            blub: diveAudioStats.blub,
            kp: diveAudioStats.kp,
            blocked: diveAudioStats.blocked,
            nodes: diveAudioStats.nodes,
            lastCue: diveAudioStats.lastCue,
            lastRatio: diveAudioStats.lastRatio,
            lastPitchHz: diveAudioStats.lastPitchHz,
            lastCutoffHz: diveAudioStats.lastCutoffHz,
            bedActive: diveAudioStats.bedActive === true,
            bedPitchHz: diveAudioStats.bedPitchHz,
            bedCutoffHz: diveAudioStats.bedCutoffHz,
            params: diveAudioParams(depthRatio(currentDepth))
          },
          scene: (ocean && ocean.krill) ? {
            present: true,
            skin: ocean.krill.root.dataset.skin || 'krill',
            accessory: ocean.krill.root.dataset.accessory || 'none',
            trail: ocean.krill.root.dataset.trail || 'none',
            topVh: Number(currentKrillTopVh.toFixed(2)),
            depthRatio: Number(depthRatio(currentDepth).toFixed(4)),
            bubbles: ocean.krill.mouth ? ocean.krill.mouth.children.length : 0,
            aria: ocean.krill.root.getAttribute('aria-label') || '',
            blub: Number(ocean.krill.root.dataset.blub) || 0,
            speech: ocean.krill.speech ? { hidden: ocean.krill.speech.hidden === true, text: ocean.krill.speech.textContent || '' } : null,
            blubBubbles: Array.isArray(ocean.krill.blubBubbles) ? ocean.krill.blubBubbles.filter((b) => b.hidden !== true).length : 0
          } : { present: false },
          oceanLayers: (ocean && ocean.layers) ? {
            count: 3,
            far: !!ocean.layers.far, mid: !!ocean.layers.mid, near: !!ocean.layers.near,
            shifts: { far: overlay ? overlay.style.getPropertyValue('--ko-far-shift') : '', mid: overlay ? overlay.style.getPropertyValue('--ko-mid-shift') : '', near: overlay ? overlay.style.getPropertyValue('--ko-near-shift') : '' }
          } : { count: 0 },
          ancientStructures: (ocean && Array.isArray(ocean.ruins)) ? ocean.ruins.map((r) => ({ depth: Number(r.dataset.depth) || 0, kind: r.dataset.kind || '', visible: r.dataset.visible === 'true', opacity: Number(r.style.opacity) || 0 })) : [],
          hudBottom: hudBottomPx, topbarBottom: topbarBottomPx,
          hudAboveDive: HUD_ABOVE_DIVE,
          pills: runAnswers.filter((a) => !a.timedOut && a.depth > 0).length,
          shield: free ? true : (st ? st.shield === true : false),
          invincible: oceanSpeedInfo().invincible,
          speed: oceanSpeedInfo(),
          almostCue: diveAudioStats.almost,
          lastEvent: lastEvent ? { type: lastEvent.type, blocked: lastEvent.blocked === true } : null,
          soClose: verdict && verdict.soClose ? {
            short: verdict.soClose.short, missing: verdict.soClose.missing, wrong: verdict.soClose.wrong,
            pattern: verdict.soClose.pattern, answerLength: verdict.soClose.answerLength,
            near: verdict.soClose.near ? Object.assign({}, verdict.soClose.near) : null,
            timedOut: verdict.soClose.timedOut === true
          } : null,
          aura: overlay ? { setId: overlay.dataset.aura || '', color: overlay.style.getPropertyValue('--ko-aura') || '', rainbow: overlay.dataset.auraRainbow === 'true' } : null,
          mascot: (() => {
            if (!mascotEl) return null;
            const r = mascotEl.getBoundingClientRect();
            const canvas = mascotEl.querySelector('[data-ko="mascot-sprite"]');
            const cr = canvas ? canvas.getBoundingClientRect() : null;
            return {
              present: true, setId: mascotEl.dataset.set || '', aura: mascotEl.dataset.aura || '',
              rainbow: mascotEl.dataset.rainbow === 'true', reducedMotion: mascotEl.dataset.reducedMotion === 'true',
              rect: { x: r.x, y: r.y, w: r.width, h: r.height },
              sprite: cr ? { x: cr.x, y: cr.y, w: cr.width, h: cr.height } : null
            };
          })(),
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
      'html.ko-dive-open,body.ko-dive-open{overflow:hidden!important;height:100%;overscroll-behavior:none}',
      'html.ko-dive-open{position:relative}',
      /* ·y perf: the home body behind the dive keeps its 100 ms heartbeat and DOM mutations; suspend its paint/layout while the dive is open. HUD/topbar live outside #app. */
      'body.ko-dive-open #app{visibility:hidden!important;content-visibility:hidden!important}',
      '.ko-overlay,.ko-overlay *,.ko-overlay *::before,.ko-overlay *::after{box-sizing:border-box}',
      '.ko-overlay{position:fixed;left:0;top:var(--ko-vv-top,0px);width:var(--ko-vv-width,100vw);height:var(--ko-vv-height,100dvh);z-index:2147483100;overflow:hidden;overflow:clip;background:#04121f;color:#eaf7ff;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;touch-action:manipulation;isolation:isolate}',
      '.ko-overlay *{box-sizing:border-box}',
      '.ko-overlay canvas,.ko-dither,.ko-snow,.ko-bubbles,.ko-glow,.ko-waterline{image-rendering:pixelated}',
      /* persistent game HUD above the dive: hidden unless the HUD toggle is on
         (HUD_ABOVE_DIVE flips the default; the user pref lives in localStorage) */
      'body.ko-dive-open:not(.ko-hud-shown) #level-hud,body.ko-dive-open:not(.ko-hud-shown) #rank-hud,body.ko-dive-open:not(.ko-hud-shown) .topbar{visibility:hidden!important}',
      'body.ko-dive-open.ko-hud-shown #level-hud{z-index:2147483200!important}',
      'body.ko-dive-open.ko-hud-shown #rank-hud{z-index:2147483200!important}',
      'body.ko-dive-open.ko-card-boost #level-hud,body.ko-dive-open.ko-card-boost #rank-hud,body.ko-dive-open.ko-card-boost .topbar{visibility:hidden!important}',
      'body.ko-dive-open.ko-hud-shown .topbar{position:relative;z-index:2147483200!important}',
      'body.ko-dive-open .topbar{pointer-events:none}',
      'body.ko-dive-open .topbar button,body.ko-dive-open .topbar a,body.ko-dive-open .topbar input,body.ko-dive-open .topbar select,body.ko-dive-open .topbar [role="button"]{pointer-events:auto}',
      'body.ko-dive-open #passive-earnings-stack,body.ko-dive-open .topbar>.passive-xp-button{display:none!important}',
      /* sea: hard pixel bands + dither, never a smooth gradient */
      '.ko-sea{position:absolute;inset:0;z-index:0;overflow:hidden}',
      '.ko-band{position:absolute;left:0;right:0;height:12.5%;transition:background-color calc(.55s * var(--ko-dur,1)) linear}',
      '.ko-band:nth-child(1){top:0}.ko-band:nth-child(2){top:12.5%}.ko-band:nth-child(3){top:25%}.ko-band:nth-child(4){top:37.5%}',
      '.ko-band:nth-child(5){top:50%}.ko-band:nth-child(6){top:62.5%}.ko-band:nth-child(7){top:75%}.ko-band:nth-child(8){top:87.5%}',
      '.ko-dither{position:absolute;inset:0;background-size:32px 32px;background-repeat:repeat;pointer-events:none;opacity:.8}',
      /* scrolling world: surface, rocks, creatures, answer pills */
      '.ko-world{position:absolute;left:0;right:0;top:0;z-index:1;transition:transform calc(.7s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1);will-change:transform;pointer-events:none}',
      '.ko-sky{position:absolute;left:0;right:0;top:0;height:19vh;background:linear-gradient(#8fe3ff 0 28%,#b8f0ff 28% 52%,#e6fbff 52% 68%,#6fd0e8 68% 100%);background-size:100% 100%}',
      '.ko-surface{position:absolute;left:0;right:0;top:0;height:26vh}',
      '.ko-island{position:absolute;left:3vw;bottom:5vh;width:clamp(160px,22vw,250px);height:auto}',
      '.ko-boat{position:absolute;left:42%;bottom:6vh;width:clamp(80px,10vw,130px);height:auto;animation:ko-bob calc(6s * var(--ko-dur,1)) steps(8) infinite alternate}',
      '.ko-buoy{position:absolute;right:20%;bottom:7vh;width:clamp(20px,3vw,34px);height:auto;animation:ko-bob calc(5s * var(--ko-dur,1)) steps(6) infinite alternate}',
      '.ko-turtle-float{position:absolute;right:7vw;bottom:5vh;width:clamp(64px,9vw,112px);height:auto;animation:ko-bob calc(7s * var(--ko-dur,1)) steps(8) infinite alternate}',
      '.ko-narr{position:absolute;left:max(12px,env(safe-area-inset-left));bottom:calc(max(14px,env(safe-area-inset-bottom)) + 48px);z-index:3;max-width:min(48vw,420px);padding:4px 9px;border-radius:4px;background:#04121fb8;color:#dff6ff;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:clamp(11px,1.5vw,15px);line-height:1.25;text-shadow:2px 2px 0 #001018;pointer-events:none}',
      '.ko-narr[hidden]{display:none!important}',
      '.ko-waterline{position:absolute;left:0;right:0;top:18vh;height:2vh;background-size:64px 32px;background-repeat:repeat-x;opacity:.9}',
      '.ko-rock{position:absolute;top:0;height:100%;width:auto;z-index:1;pointer-events:none}',
      '.ko-rock-l{left:0}.ko-rock-r{right:0;transform:scaleX(-1)}',
      /* v19-53: layered ocean parallax + deep ancient ruins */
      '.ko-ocean-layer{position:absolute;left:0;right:0;top:-40vh;width:100%;height:340vh;z-index:0;pointer-events:none;image-rendering:pixelated;will-change:transform;transition:transform calc(.7s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1)}',
      '.ko-layer-far{transform:translateY(var(--ko-far-shift,0vh));opacity:var(--ko-layer-far,.6)}',
      '.ko-layer-mid{transform:translateY(var(--ko-mid-shift,0vh));opacity:var(--ko-layer-mid,.7)}',
      '.ko-layer-near{transform:translateY(var(--ko-near-shift,0vh));opacity:var(--ko-layer-near,0)}',
      '.ko-ruins{position:absolute;inset:0;z-index:1;pointer-events:none}',
      '.ko-ruin{position:absolute;width:clamp(84px,13vw,150px);height:auto;image-rendering:pixelated;opacity:0;transition:opacity .35s linear;filter:drop-shadow(0 0 8px rgba(79,214,255,.2))}',
      '.ko-ruin[data-visible="false"]{visibility:hidden}',
      'body.reduced-motion .ko-ocean-layer,body.motion-off .ko-ocean-layer{transition:none}',
      '@media (prefers-reduced-motion: reduce){.ko-ocean-layer{transition:none}}',
      '.ko-life{position:absolute;inset:0;pointer-events:none;overflow:hidden}',
      '.ko-crit{position:absolute;image-rendering:pixelated;height:auto;transform-origin:center}',
      '.ko-fish{width:clamp(56px,8vw,92px);opacity:var(--ko-fish,0);animation:ko-swim calc(7s * var(--ko-dur,1)) steps(8) infinite alternate}',
      '.ko-fish2{width:clamp(44px,6vw,72px);opacity:var(--ko-fish,0);animation:ko-swim calc(9s * var(--ko-dur,1)) steps(10) infinite alternate-reverse}',
      '.ko-jelly{width:clamp(38px,5vw,60px);opacity:var(--ko-jelly,0);animation:ko-bob calc(5s * var(--ko-dur,1)) steps(6) infinite alternate}',
      '.ko-jelly2{width:clamp(30px,4vw,48px);opacity:var(--ko-jelly,0);animation:ko-bob calc(6s * var(--ko-dur,1)) steps(8) infinite alternate-reverse}',
      '.ko-jelly3{width:clamp(34px,4.5vw,54px);opacity:var(--ko-jelly,0);animation:ko-bob calc(7s * var(--ko-dur,1)) steps(7) infinite alternate}',
      '.ko-angler{width:clamp(82px,11vw,128px);opacity:var(--ko-angler,0);animation:ko-sway calc(6s * var(--ko-dur,1)) steps(8) infinite alternate}',
      '.ko-squid{width:clamp(52px,7vw,86px);opacity:var(--ko-squid,0);animation:ko-sway calc(8s * var(--ko-dur,1)) steps(10) infinite alternate-reverse}',
      '.ko-whale{width:clamp(180px,28vw,340px);opacity:var(--ko-whale,0);animation:ko-cross calc(26s * var(--ko-dur,1)) steps(20) infinite alternate}',
      'body.reduced-motion .ko-whale,body.motion-off .ko-whale{left:4%}',
      '.ko-lively-crit[data-visible="false"]{display:none}',
      '.ko-lively-fish{width:clamp(48px,6.5vw,80px);animation:ko-swim calc(8s * var(--ko-dur,1)) steps(8) infinite alternate}',
      '.ko-lively-fish2{width:clamp(38px,5.5vw,66px);animation:ko-swim calc(9s * var(--ko-dur,1)) steps(10) infinite alternate-reverse}',
      '.ko-lively-jelly{width:clamp(32px,4.5vw,54px);animation:ko-bob calc(5.5s * var(--ko-dur,1)) steps(6) infinite alternate}',
      '.ko-lively-jelly2{width:clamp(30px,4vw,48px);animation:ko-bob calc(6.5s * var(--ko-dur,1)) steps(8) infinite alternate-reverse}',
      '.ko-lively-shrimp{width:clamp(30px,4vw,48px);animation:ko-swim calc(5s * var(--ko-dur,1)) steps(7) infinite alternate}',
      '.ko-lively-crab{width:clamp(34px,4.5vw,54px);animation:ko-sway calc(6s * var(--ko-dur,1)) steps(6) infinite alternate}',
      '.ko-lively-turtle{width:clamp(58px,8vw,96px);animation:ko-swim calc(12s * var(--ko-dur,1)) steps(10) infinite alternate}',
      '.ko-lively-shark{width:clamp(100px,14vw,170px);animation:ko-cross calc(16s * var(--ko-dur,1)) steps(12) infinite alternate}',
      '.ko-lively-eel{width:clamp(70px,9vw,118px);animation:ko-sway calc(7s * var(--ko-dur,1)) steps(9) infinite alternate-reverse}',
      '.ko-lively-angler{width:clamp(68px,9vw,108px);animation:ko-sway calc(6.5s * var(--ko-dur,1)) steps(8) infinite alternate}',
      'body.reduced-motion .ko-lively-crit,body.motion-off .ko-lively-crit,body.ko-effects-off .ko-lively-crit{animation:none!important}',
      '@media (prefers-reduced-motion: reduce){.ko-lively-crit{animation:none!important}}',
      'body.reduced-motion .ko-card,body.reduced-motion .ko-pill,body.reduced-motion .ko-prev-label,body.reduced-motion .ko-ruler-marker,body.motion-off .ko-card,body.motion-off .ko-pill,body.motion-off .ko-prev-label,body.motion-off .ko-ruler-marker{transition:none}',
      '@media (prefers-reduced-motion: reduce){.ko-avatar{filter:none}.ko-whale{left:4%}}',
      '@media (prefers-reduced-motion: reduce){.ko-card,.ko-pill,.ko-prev-label,.ko-ruler-marker,.ko-world,.ko-scene-krill{transition:none}}',
      'body.reduced-motion .ko-world,body.motion-off .ko-world,body.reduced-motion .ko-scene-krill,body.motion-off .ko-scene-krill,body.ko-effects-off .ko-scene-krill{transition:none}',
      /* fixed pixel layers */
      '.ko-vig{position:absolute;inset:0;pointer-events:none;z-index:2;background:linear-gradient(to bottom,transparent 0 58%,#00120e33 58% 72%,#00120e77 72% 85%,#00120ebb 85% 94%,#00120ee6 94% 100%);opacity:var(--ko-vig,0)}',
      '.ko-eyes{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:var(--ko-eye,0)}',
      '.ko-ice-biome{box-shadow:inset 0 0 70px #d9f5ff44}',
      '.ko-ice-biome .ko-band{filter:none}.ko-ice-biome .ko-dither{opacity:.08}.ko-ice-biome .ko-ocean-layer{opacity:.12!important}.ko-ice-biome .ko-life{opacity:.18}.ko-ice-biome .ko-vig{opacity:.12!important}.ko-ice-biome .ko-snow,.ko-ice-biome .ko-bubbles,.ko-ice-biome .ko-glow,.ko-ice-biome .ko-rays{opacity:.08!important}.ko-ice-crystals{display:none}.ko-ice-biome .ko-ice-crystals{display:block;position:absolute;inset:0;z-index:2;pointer-events:none}.ko-ice-crystal{position:absolute;width:34px;height:110px;background:linear-gradient(135deg,#f4fcffbb,#b9edff55);clip-path:polygon(50% 0,100% 38%,72% 100%,28% 100%,0 38%);opacity:.55}.ko-ice-crystal-0{left:1%;top:8%;transform:rotate(-18deg)}.ko-ice-crystal-1{left:5%;top:32%;width:24px;height:80px;transform:rotate(12deg)}.ko-ice-crystal-2{right:1%;top:18%;transform:scaleX(-1) rotate(-15deg)}.ko-ice-crystal-3{right:5%;top:48%;width:24px;height:80px;transform:scaleX(-1) rotate(10deg)}',
      '.ko-snowball-memory{border:1px solid #c9edf055;background:linear-gradient(135deg,#d9f5ff22,#ffffff08)}',
      '.ko-snowball-title{font-weight:800;color:#d9f5ff}.ko-snowball-marks{display:flex;flex-wrap:wrap;align-items:stretch;gap:6px;margin-top:9px;min-height:0}.ko-snowball-mark{display:inline-flex;align-items:baseline;justify-content:flex-start;gap:5px;max-width:100%;min-width:58px;padding:4px 7px;border:1px solid #b9edff77;border-radius:5px;background:#d9f5ff18;color:#eafaff;font-size:11px;font-weight:700;white-space:normal;text-align:left}.ko-snowball-label{font-weight:600;color:#c8e9f5}.ko-snowball-value{font-weight:800;color:#fff;white-space:nowrap}.ko-snowball-empty{margin:8px 0 0}',
      '.ko-eye{position:absolute;width:28px;height:16px;image-rendering:pixelated;animation:ko-breathe calc(3.2s * var(--ko-dur,1)) steps(4) infinite alternate}',
      '.ko-eye-l{left:5%;top:72%}.ko-eye-r{right:6%;top:22%;width:36px;height:20px}',
      '.ko-rays{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:var(--ko-ray,0);background:repeating-linear-gradient(104deg,transparent 0 6%,rgba(190,240,255,.11) 6% 8%,transparent 8% 15%)}',
      '.ko-snow{position:absolute;left:0;right:0;top:-100%;height:200%;pointer-events:none;z-index:2;opacity:var(--ko-snow,0);background-size:calc(128px / var(--ko-lively-snow-scale,1)) calc(128px / var(--ko-lively-snow-scale,1));background-repeat:repeat;animation:ko-fall calc(18s * var(--ko-dur,1)) linear infinite;will-change:transform}',
      '.ko-bubbles{position:absolute;left:0;right:0;top:0;height:200%;pointer-events:none;z-index:2;opacity:var(--ko-bubble,0);background-size:calc(128px / var(--ko-lively-bubble-scale,1)) calc(128px / var(--ko-lively-bubble-scale,1));background-repeat:repeat;animation:ko-rise calc(14s * var(--ko-dur,1)) linear infinite;will-change:transform}',
      '.ko-glow{position:absolute;inset:0;pointer-events:none;z-index:2;opacity:var(--ko-glow,0);background-size:96px 96px;background-repeat:repeat;animation:ko-glow calc(4s * var(--ko-dur,1)) steps(4) infinite alternate;will-change:opacity}',
      '.ko-sonar{position:absolute;right:4%;bottom:16%;width:18px;height:18px;pointer-events:none;z-index:2;opacity:var(--ko-sonar,0)}',
      '.ko-sonar::before,.ko-sonar::after{content:\'\';position:absolute;left:0;top:0;width:18px;height:18px;border:2px solid #8ff0d8;border-radius:0;animation:ko-ping calc(3s * var(--ko-dur,1)) steps(6) infinite}',
      '.ko-sonar::after{animation-delay:calc(1.5s * var(--ko-dur,1))}',
      '.ko-paused,.ko-paused *{animation-play-state:paused!important}',
      '.ko-sonar.ko-paused::before,.ko-sonar.ko-paused::after{animation-play-state:paused!important}',
      /* stage: top bar, ruler, center card, gear, drawer */
      '.ko-panel{position:absolute;inset:0;z-index:3;pointer-events:none}',
      '.ko-topbar{position:absolute;left:0;right:0;top:calc(var(--ko-hud-bottom,0px) + 6px);z-index:5;display:flex;flex-direction:column;gap:3px;padding:0 max(10px,env(safe-area-inset-right)) 0 max(10px,env(safe-area-inset-left));pointer-events:none}',
      '.ko-topbar-main{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:6px;pointer-events:none}',
      '.ko-top-left,.ko-top-right{display:flex;align-items:center;gap:4px;flex-wrap:wrap;pointer-events:auto;min-width:0}',
      '.ko-top-right{justify-content:flex-end}.ko-top-center{display:flex;justify-content:center;pointer-events:auto}',
      '.ko-purse-stack{display:flex;flex-direction:column;gap:2px;align-items:stretch}',
      '.ko-mode-picker{display:flex;flex-wrap:wrap;gap:6px;align-items:stretch;margin:8px 0}.ko-mode-pick-title{flex:1 0 100%;margin:0}.ko-mode-card{flex:1 1 160px;display:flex;flex-direction:column;gap:4px;padding:7px;border:2px solid #1b4a63;border-radius:5px;background:#04121fcc;min-width:0}.ko-mode-card[data-current="true"]{border-color:#8ff0d8}.ko-mode-name{font-size:12px;color:#dff3ff}.ko-mode-note{font-size:10px;color:#9fc4e0;line-height:1.25;flex:1}.ko-mode-card .ko-btn{width:100%}',
      '.ko-shop-rarity{display:inline-block;margin:2px 4px 0 0;padding:1px 5px;border-radius:3px;font-size:10px;font-weight:700;border:1px solid #3b6f8c;color:#dff3ff;background:#0a2233}.ko-shop-rarity[data-rarity="uncommon"]{border-color:#4fd18b;color:#b7ffd8}.ko-shop-rarity[data-rarity="rare"]{border-color:#5aa9ff;color:#cfe6ff}.ko-shop-rarity[data-rarity="legendary"]{border-color:#ffcf5a;color:#fff0b8}.ko-shop-level{display:inline-block;margin:2px 4px 0 0;padding:1px 5px;border-radius:3px;font-size:10px;font-weight:700;color:#ffe9a8;background:#1a2b1b;border:1px solid #6f7a3b}.ko-shop-owned-head{display:flex;flex-wrap:wrap;align-items:center;gap:3px}.ko-shop-actions{flex-wrap:wrap}.ko-shop-reroll-poor{flex:1 0 100%;font-size:11px}',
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
      '.ko-pet-ride{display:flex;flex-wrap:wrap;gap:5px;align-items:stretch;width:100%;pointer-events:none;padding:0 calc(var(--ko-ruler-w,72px) + 8px) 0 2px}',
      '.ko-pet-ride[hidden]{display:none}',
      '.ko-pet-ride-item{display:flex;align-items:center;gap:5px;min-width:0;max-width:min(100%,340px);padding:3px 7px 3px 4px;border:1px solid #2b6f72;border-radius:10px;background:#041e26e6;color:#dff7ff;font-size:10px;line-height:1.25;box-shadow:2px 2px 0 #001018}',
      '.ko-pet-ride-art{width:28px;height:28px;flex:0 0 28px;border-radius:50%;overflow:hidden;background:#081c24;border:1px solid #2b4f60}',
      '.ko-pet-ride-art svg{display:block;width:100%;height:100%}',
      '.ko-pet-ride-text{display:flex;flex-direction:column;min-width:0;gap:1px}',
      '.ko-pet-ride-name{font-size:11px;color:#fff4cf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:160px}',
      '.ko-pet-ride-bubble{color:#b9f4d2;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px}',
      '@media (max-width:620px){.ko-pet-ride{padding-right:calc(var(--ko-ruler-w,60px) + 6px)}.ko-pet-ride-bubble{max-width:150px}}',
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
      '.ko-ruler-marker{position:absolute;right:0;top:0;transform:translateY(-50%);display:flex;align-items:center;gap:2px;transition:transform calc(.55s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1);z-index:2}',
      '.ko-ruler-marker.ko-ruler-snap{transition:none!important}',
      '.ko-ruler-flag{display:block;width:12px;height:14px;background:#ff4fd8;clip-path:polygon(0 0,100% 50%,0 100%)}',
      '.ko-ruler-current{display:block;background:#04121f;border:2px solid #ff4fd8;color:#ff7adf;font-size:clamp(8px,1.1vh,10px);line-height:1.2;padding:1px 4px;border-radius:4px;white-space:nowrap;font-variant-numeric:tabular-nums;font-weight:700}',
      'body.reduced-motion .ko-ruler-marker,body.motion-off .ko-ruler-marker{transition:none}',
      /* center prompt card */
      '.ko-center{position:absolute;left:max(54px,env(safe-area-inset-left));right:78px;top:var(--ko-ruler-top,120px);bottom:max(10px,env(safe-area-inset-bottom));z-index:4;display:flex;align-items:center;justify-content:center;pointer-events:none;overflow:hidden;overflow:clip}',
      '.ko-card{pointer-events:auto;width:min(620px,100%);max-height:calc(100dvh - var(--ko-ruler-top,120px) - max(12px,env(safe-area-inset-bottom)));overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:12px 14px;border:3px solid #1b4a63;border-radius:6px;background:#04121fee;color:#eaf7ff;box-shadow:4px 4px 0 #001018;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;transition:opacity .22s ease,transform .22s ease}',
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
      '.ko-tight .ko-summary-list{max-height:clamp(56px,13vh,140px);margin:2px 0;gap:2px}',
      '.ko-tight .ko-summary-row{padding:1px 4px;font-size:10px}',
      '.ko-tight .ko-end-buttons{margin-top:3px;gap:5px}',
      '.ko-tight .ko-end-buttons .ko-btn{min-height:28px;padding:3px 10px;font-size:11px}',
      '.ko-tight .ko-summary-total{margin:0 0 2px;font-size:12px}',
      '.ko-tight .ko-summary-progress{margin:1px 0 2px}',
      '.ko-tight .ko-reward-note{font-size:9px}',
      '.ko-tight .ko-daily-bonus,.ko-tight .ko-ach-line,.ko-tight .ko-levelup,.ko-tight .ko-ballast-note{margin:1px 0;font-size:9px;line-height:11px}',
      '.ko-tight .ko-summary-list{gap:1px;margin:2px 0}',
      '.ko-tight .ko-summary-row{padding:0 4px;line-height:1.2}',
      '.ko-tight .ko-end-buttons .ko-btn{min-height:26px;padding:2px 9px;font-size:10px}',
      '.ko-title{margin:0 0 4px;font-size:16px;line-height:1.2;color:#fff}',
      '.ko-sub{margin:0 0 6px;font-size:11px;line-height:1.35;color:#bfe6f7}',
      '.ko-diff{font-size:10px;letter-spacing:1.6px;color:#ffe89a;margin:0 0 4px}',
      '.ko-ask-head{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin:0 0 4px}',
      '.ko-ask-head .ko-diff{margin:0}',
      '.ko-mode-chip{font-size:9px;letter-spacing:.8px;color:#8ff0d8;border-color:#2f6ea8;text-transform:uppercase}',
      '.ko-ask-depth{margin-left:auto;font-size:10px;color:#bfe6f7;font-variant-numeric:tabular-nums;white-space:nowrap}',
      '.ko-prompt{font-size:clamp(18px,2.8vh,26px);line-height:1.25;margin:0 0 6px;color:#fff;font-weight:700}',
      '.ko-weirder{margin:0 0 3px;font-size:10px;color:#9fc4e0;line-height:1.3}',
      '.ko-hint{margin:0 0 8px;font-size:11px;color:#8ff0d8;line-height:1.3}',
      '.ko-error{margin:4px 0 0;color:#ff6b7d;font-weight:700;font-size:12px;line-height:1.3}',
      '.ko-error[hidden]{display:none}',
      '.ko-levelup{margin:4px 0;color:#ffe89a;font-size:11px;font-weight:700}',
      '.ko-ballast-note{margin:4px 0 0;color:#bfe6f7;font-size:11px;letter-spacing:.4px}',
      '.ko-start-wrap{display:flex;flex-direction:column;align-items:center;gap:5px;margin-top:8px;pointer-events:auto}',
      '.ko-start{min-height:36px;padding:5px 14px;font-size:12px;letter-spacing:1px;opacity:.9}',
      '.ko-clock-count{display:inline-block;padding:7px 16px;border:2px solid #3b7fa8;border-radius:999px;background:#04121fd9;color:#eaf7ff;font-weight:700;font-size:clamp(12px,1.8vw,15px);letter-spacing:1.4px;text-align:center}',
      '.ko-clock-hint{margin:0;font-size:9px;color:#9fc4e0;text-align:center}',
      /* Krillion-style ask layout: dark prompt card top-centre, bottom dive bar */
      '.ko-ask-shell{background:transparent;border:none;box-shadow:none;padding:2vh 0 0;width:100%;height:100%;max-height:none;overflow:visible;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:8px;pointer-events:none}',
      '.ko-ask-shell .ko-start-wrap{margin-top:auto;margin-bottom:6vh}',
      '.ko-ask-shell .ko-dive-bar{margin-top:auto;margin-bottom:2vh}',
      '.ko-prompt-card{pointer-events:auto;width:min(560px,100%);padding:12px 16px;border:3px solid #1b4a63;border-radius:6px;background:#04121fee;box-shadow:4px 4px 0 #001018;text-align:center;transition:opacity .22s ease,transform .22s ease}',
      '.ko-prompt-card.ko-leaving{opacity:0;transform:translateY(10px);pointer-events:none}',
      '.ko-prompt-card .ko-prompt{margin:2px 0 6px}',
      '.ko-prompt-card .ko-hint{margin:0}',
      '.ko-prompt-card .ko-ask-head{justify-content:center}',
      '.ko-prompt-card .ko-ask-depth{margin-left:0}',
      '.ko-dive-bar{pointer-events:auto;width:min(620px,100%);padding:8px 10px;border:3px solid #1b4a63;border-radius:8px;background:#04121fee;box-shadow:4px 4px 0 #001018}',
      '.ko-dive-bar .ko-row{margin-top:0}',
      '.ko-dive-bar .ko-free-note{margin:4px 0 0;text-align:center}',
      '.ko-dive-bar .ko-clock-hint{display:none}',
      '.ko-hud-toggle{font-size:10px;letter-spacing:.8px}',
      '.ko-row{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin-top:6px}',
      '.ko-form{margin:0}',
      '.ko-input-row{flex-wrap:nowrap}',
      '.ko-clock{position:relative;flex:none;width:46px;height:46px;border:2px solid #1b4a63;border-radius:50%;background:#02131f}',
      '.ko-clock-seg{position:absolute;left:50%;top:50%;width:3px;height:6px;margin-left:-1.5px;margin-top:-3px;background:#234b5f}',
      '.ko-clock-seg.ko-on{background:#ff7ae3}',
      '.ko-clock-num{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:13px;color:#fff;font-variant-numeric:tabular-nums}',
      '.ko-air{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:3px 6px;border:2px solid #1b4a63;border-radius:4px;background:#02131f;min-width:74px}',
      '.ko-air-label{font-size:10px;font-weight:700;color:#8ff0d8;letter-spacing:.4px;white-space:nowrap;font-variant-numeric:tabular-nums}',
      '.ko-air[data-air="0"] .ko-air-label{color:#ff6b7d}',
      '.ko-air-bubbles{display:flex;gap:3px}',
      '.ko-air-bubble{display:block;width:9px;height:9px;border-radius:50%;border:1px solid #2f6ea8;background:#04121f}',
      '.ko-air-bubble.ko-on{background:#8ff0d8;border-color:#dff3ff;box-shadow:0 0 4px #8ff0d880}',
      /* no-catch verdict screen */
      '.ko-verdict{width:min(440px,100%);text-align:center;padding:16px 14px}',
      '.ko-verdict-tag{display:inline-block;margin:0 0 6px;padding:2px 8px;border:2px solid #2f6ea8;border-radius:3px;background:#061a2b;color:#bfe6f7;font-size:10px;letter-spacing:1.2px;text-transform:uppercase}',
      '.ko-verdict-title{font-size:clamp(24px,4.4vh,34px);letter-spacing:2px;margin:0 0 6px;color:#ffe89a}',
      '.ko-verdict-note{margin:0 0 8px;font-size:12px;color:#bfe6f7;line-height:1.35}',
      '.ko-verdict-air{margin:4px 0;font-size:12px;font-weight:700;color:#8ff0d8}',
      '.ko-verdict-out{margin:4px 0 0;font-size:13px;font-weight:800;color:#ff6b7d;letter-spacing:1px;text-transform:uppercase}',
      /* correct-answer verdict after the sink stops */
      '.ko-verdict-good{width:min(520px,100%);padding:10px 12px;background:#04121fcc;border-color:#1b4a63}',
      '.ko-verdict-tier{font-size:clamp(34px,7vh,62px);line-height:1.02;font-weight:800;letter-spacing:2px;color:#ffe89a;text-transform:uppercase;text-shadow:3px 3px 0 #001018}',
      '.ko-verdict-pts{margin-top:4px;font-size:clamp(16px,2.6vh,22px);font-weight:700;color:#ff7ae3;font-variant-numeric:tabular-nums}',
      '.ko-verdict-sink{display:flex;align-items:center;justify-content:center;gap:6px;margin-top:2px;font-size:clamp(12px,1.9vh,15px);color:#dff6ff;font-variant-numeric:tabular-nums}',
      '.ko-verdict-sink .ko-buck-icon{color:#ffe89a;font-size:1.1em}',
      '.ko-verdict-interest{margin-top:4px;font-size:clamp(11px,1.7vh,14px);font-weight:700;color:#8ff0d8;font-variant-numeric:tabular-nums}',
      '.ko-verdict-prompt{margin:6px 0 0}',
      '.ko-input{flex:1;min-width:80px;min-height:36px;padding:5px 8px;border:2px solid #2f6ea8;border-radius:4px;background:#04121f;color:#eaf7ff;font:inherit;font-size:13px}',
      '.ko-input:focus-visible{border-color:#ffe89a;outline:none}',
      '.ko-input::placeholder{color:#7da7bf;opacity:1}',
      '.ko-soft{font-size:10px;color:#9fc4e0;line-height:1.35}',
      '.ko-entry-head{display:flex;align-items:center;gap:10px;margin-bottom:4px}',
      '.ko-avatar-wrap{display:flex;align-items:center;justify-content:center;flex:none}',
      '.ko-avatar{display:block;image-rendering:pixelated;width:auto;height:auto;max-width:100%}',
      '.ko-avatar,.ko-skin-face canvas,.ko-scene-sprite,.ko-scene-accessory,.ko-scene-trail{image-rendering:pixelated;-ms-interpolation-mode:nearest-neighbor}',
      '.ko-entry-titles{min-width:0}',
      '.ko-stats{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}',
      '.ko-stat{display:flex;flex-direction:column;gap:1px;padding:4px 6px;border:2px solid #164a6b;background:#061a2b;min-width:76px}',
      '.ko-stat-label{font-size:8px;color:#9fc4e0;text-transform:uppercase;letter-spacing:.5px}',
      '.ko-stat-value{font-size:12px;color:#fff}',
      '.ko-entry-row{margin-top:6px}',
      /* end summary */
      '.ko-end{width:min(680px,100%)}',
      '.ko-summary-caption{font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:#8fb8cf}',
      '.ko-summary-depth{font-size:clamp(30px,7vh,54px);line-height:1.05;font-weight:800;color:#fff;margin:2px 0 2px;font-variant-numeric:tabular-nums}',
      '.ko-summary-total{font-size:14px;color:#ffe89a;font-weight:700;margin:0 0 6px;font-variant-numeric:tabular-nums}',
      '.ko-rewards{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 8px}',
      '.ko-reward{padding:2px 6px;border:2px solid #1b4a63;background:#061a2b;color:#ffe89a;font-size:11px}',
      '.ko-summary-list{display:flex;flex-direction:column;gap:3px;margin:6px 0;max-height:38vh;overflow:auto}',
      '.ko-summary-progress{display:flex;align-items:center;flex-wrap:wrap;gap:3px;margin:2px 0 6px}',
      '.ko-pip{display:block;width:11px;height:11px;border:1px solid #2f6ea8;background:#04121f}',
      '.ko-pip.ko-on{background:#8ff0d8;border-color:#dff3ff}',
      '.ko-summary-progress-text{margin-left:6px;font-size:10px;letter-spacing:1.2px;color:#ffe89a}',
      '.ko-summary-row{display:flex;align-items:center;gap:5px;padding:3px 5px;border:1px solid #164a6b;background:#061a2b;font-size:10px;line-height:1.3}',
      '.ko-summary-no{flex:none;min-width:14px;color:#7da7bf;font-variant-numeric:tabular-nums}',
      '.ko-summary-prompt{flex:1;min-width:0;color:#dff3ff}',
      '.ko-summary-arrow{color:#7da7bf}',
      '.ko-summary-answer{color:#8ff0d8;max-width:42%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.ko-summary-meta{color:#ffe89a;white-space:nowrap}',
      '.ko-end-buttons{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin-top:8px}',
      '.ko-end{display:flex;flex-direction:column;overflow:hidden}',
      '.ko-end>*{flex:0 0 auto}',
      '.ko-end .ko-summary-list{flex:1 1 auto;min-height:0;overflow:auto}',
      '.ko-end .ko-end-buttons{flex:0 0 auto;position:sticky;bottom:0;background:#04121f;z-index:1}',
      '.ko-end-buttons .ko-btn{min-height:38px;padding:6px 14px;font-size:12px}',
      /* gear + drawer (folded-away shelf, level, reqs, skins) */
      '.ko-gear-btn{position:absolute;left:max(8px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));z-index:6;pointer-events:auto;width:34px;height:38px;padding:0;font-size:16px;background:#041826e6}',
      '.ko-drawer{position:absolute;left:max(8px,env(safe-area-inset-left));top:var(--ko-ruler-top,120px);bottom:max(10px,env(safe-area-inset-bottom));width:min(430px,calc(100vw - 86px));z-index:7;overflow:auto;pointer-events:auto;background:#04121ff7;border:3px solid #1b4a63;border-radius:6px;padding:8px 10px;color:#eaf7ff;font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;box-shadow:4px 4px 0 #001018}',
      '.ko-drawer[hidden]{display:none}',
      '.ko-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:6px}',
      '.ko-exchange{margin:8px 0 6px;padding:6px 8px;border:2px solid #1b4a63;border-radius:4px;background:#041826cc}',
      '.ko-exchange-rate{margin:2px 0 5px;color:#bfe6f7;font-size:10px;letter-spacing:.2px}',
      '.ko-exchange-row{display:flex;flex-wrap:wrap;gap:4px}',
      '.ko-exchange-btn{font:10px/1.2 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;padding:4px 6px;border:2px solid #1b4a63;border-radius:4px;background:#0b3045;color:#eaf7ff;cursor:pointer}',
      '.ko-exchange-btn:disabled{opacity:.45;cursor:default}',
      '.ko-exchange-msg{margin:5px 0 0;color:#ffb3a6;font-size:10px}',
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
      '.ko-shop-panel{width:min(760px,100%);max-height:calc(100dvh - var(--ko-ruler-top,120px) - max(12px,env(safe-area-inset-bottom)));min-height:0;-webkit-overflow-scrolling:touch;overscroll-behavior:contain}',
      '.ko-shop-head .ko-title{margin:0 0 3px}',
      '.ko-shop-head .ko-sub{margin:0 0 6px}',
      '.ko-shop-wallet{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:4px 0 6px;font-size:11px}',
      '.ko-shop-bucks{color:#ffe14d}',
      '.ko-shop-count{color:#9fc4e0}',
      '.ko-shop-step{margin:0 0 4px;font-size:10px}',
      '.ko-shop-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:6px;margin:5px 0 8px}',
      '.ko-shop-offer{display:flex;flex-direction:column;gap:3px;padding:6px;border:2px solid #164a6b;background:#061a2b}',
      '.ko-shop-offer[data-owned="true"]{border-color:#2f8f6f}',
      '.ko-shop-tag{font-size:8px;color:#8ff0d8;letter-spacing:.5px;text-transform:uppercase}',
      '.ko-shop-name{font-size:11px;color:#ffe89a}',
      '.ko-shop-desc{margin:0;font-size:9px;line-height:1.35;color:#bfe6f7;flex:1}',
      '.ko-shop-price{font-size:10px;color:#ffe14d}',
      '.ko-shop-offer .ko-btn{width:100%;min-height:28px;font-size:10px;padding:3px 5px}',
      '.ko-shop-offer .ko-btn[disabled]{opacity:.55;cursor:default}',
      '.ko-shop-full{font-size:9px;color:#ffb3b3;padding:3px 0}',
      '.ko-shop-active{margin:6px 0;padding:5px 6px;border:2px solid #12364f;background:#031520}',
      '.ko-shop-owned-group{margin:3px 0 5px}',
      '.ko-shop-group-label{display:block;font-size:9px;color:#8ff0d8;margin-bottom:2px}',
      '.ko-shop-owned-row{display:flex;align-items:flex-start;gap:5px;padding:3px 4px;border:1px solid #12364f;background:#041826;margin-bottom:2px;font-size:9px}',
      '.ko-shop-owned-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}',
      '.ko-shop-owned-name{color:#ffe89a;font-size:10px}',
      '.ko-shop-owned-desc{color:#bfe6f7;line-height:1.3}',
      '.ko-shop-owned-row .ko-btn{min-height:24px;padding:2px 5px;font-size:9px;flex:none}',
      '.ko-shop-actions{display:flex;justify-content:flex-end;margin-top:6px}',
      '.ko-shop-locked{margin:6px 0;padding:5px 6px;border:1px solid #5a3a2a;background:#1a0f0a;color:#ffd6a0;font-size:10px}',
      '.ko-shop-lock{margin:4px 0 0;color:#ffd6a0;font-size:9px}',
      '.ko-shop-empty{margin:2px 0;font-size:9px}',
      '.ko-faucet-corner{position:absolute;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));z-index:7;pointer-events:auto;min-height:34px;border-color:#ffe14d;color:#ffe14d;background:#2a1f04}',
      '.ko-faucet-corner[hidden]{display:none}',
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
      '.ko-pill{position:absolute;left:6%;transform:translateY(-50%);display:flex;align-items:center;gap:4px;transition:top calc(.6s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1)}',
      '.ko-pill-blob{display:block;width:14px;height:14px;background:#ff4fd8;border:2px solid #ffb3f2;border-radius:0;box-shadow:2px 2px 0 #001018;image-rendering:pixelated}',
      '.ko-pill-label{background:#04121f;color:#fff;border:1px solid #9fc4e0;font-size:10px;line-height:14px;padding:0 4px;white-space:nowrap;max-width:160px;overflow:hidden;text-overflow:ellipsis}',
      '.ko-prev-label{position:absolute;left:6%;transform:none;color:#9fc4e0;font-size:9px;letter-spacing:1px;background:#04121fcc;padding:1px 3px;border:1px solid #1b4a63;white-space:nowrap;transition:top calc(.6s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1)}',
      '.ko-pill-on-krill{transition:none!important;z-index:6}',
      '.ko-sinking .ko-world,.ko-sinking .ko-scene-krill,.ko-sinking .ko-ruler-marker,.ko-sinking .ko-pill,.ko-sinking .ko-prev-label{transition:none!important}',
      /* Krillion in the dive scene: sprite + accessory + trail + mouth bubbles */
      '.ko-scene-krill{position:absolute;right:clamp(78px,15vw,240px);top:20vh;width:clamp(128px,15vw,180px);height:auto;aspect-ratio:2/1;z-index:2;pointer-events:none}',
      '@keyframes ko-sink-dive{from{transform:translateY(var(--ko-sink-from,-38vh))}to{transform:translateY(0)}}',
      '@keyframes ko-sink-bubbles{0%{opacity:.9;transform:translateY(10px)}100%{opacity:0;transform:translateY(-36px)}}',
      '@keyframes ko-trail-sink{0%{opacity:.35;transform:translateY(-12%)}100%{opacity:1;transform:translateY(0)}}',
      '.ko-scene-krill.ko-sinking{animation:ko-sink-dive var(--ko-sink-dur,.7s) cubic-bezier(.2,.7,.2,1) both}',
      '.ko-scene-krill.ko-sinking .ko-scene-trail{animation:ko-trail-sink var(--ko-sink-dur,.7s) linear both}',
      '.ko-scene-krill.ko-sinking::after{content:"";position:absolute;left:24%;top:56%;width:6px;height:6px;background:#d9f7ff;box-shadow:18px 6px 0 #d9f7ff,40px -4px 0 #d9f7ff,62px 8px 0 #d9f7ff;opacity:.85;animation:ko-sink-bubbles var(--ko-sink-dur,.7s) steps(6) both;pointer-events:none}',
      'body.reduced-motion .ko-scene-krill.ko-sinking,body.motion-off .ko-scene-krill.ko-sinking,body.ko-effects-off .ko-scene-krill.ko-sinking,body.reduced-motion .ko-scene-krill.ko-sinking .ko-scene-trail,body.motion-off .ko-scene-krill.ko-sinking .ko-scene-trail,body.ko-effects-off .ko-scene-krill.ko-sinking .ko-scene-trail{animation:none!important}',
      'body.reduced-motion .ko-scene-krill.ko-sinking::after,body.motion-off .ko-scene-krill.ko-sinking::after,body.ko-effects-off .ko-scene-krill.ko-sinking::after{display:none}',
      '@media (prefers-reduced-motion: reduce){.ko-scene-krill.ko-sinking,.ko-scene-krill.ko-sinking .ko-scene-trail{animation:none!important}.ko-scene-krill.ko-sinking::after{display:none}}',
      '.ko-scene-trail,.ko-scene-sprite,.ko-scene-accessory,.ko-scene-accessory-back{position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated}',
      '.ko-scene-trail{z-index:0}',
      '.ko-krill-bob{position:absolute;inset:0;z-index:1}',
      '.ko-scene-accessory-back{position:absolute;inset:0;z-index:0}',
      '.ko-scene-sprite{position:absolute;inset:0;z-index:1}',
      '.ko-scene-accessory{position:absolute;inset:0;z-index:2}',
      '.ko-krill-mouth{position:absolute;right:11%;top:44%;width:1px;height:1px;z-index:3}',
      '.ko-mouth-bubble{position:absolute;left:0;top:0;width:4px;height:4px;background:#d9f7ff;box-shadow:0 0 0 1px rgba(7,20,28,.35);opacity:.6}',
      /* v19-53: clicking the Krillion says Blub! and shoots five bubbles */
      '.ko-krill-speech{position:absolute;left:50%;bottom:calc(100% + 28px);transform:translateX(-50%);z-index:7;padding:3px 8px;border:2px solid #d9f7ff;background:#04121f;color:#d9f7ff;font-weight:800;font-size:13px;line-height:16px;letter-spacing:.5px;white-space:nowrap;text-shadow:1px 1px 0 #001018;box-shadow:2px 2px 0 #001018;pointer-events:none;image-rendering:pixelated}',
      '.ko-krill-speech[hidden]{display:none!important}',
      '.ko-blub-bubble{position:absolute;left:50%;top:44%;width:7px;height:7px;border-radius:50%;background:#d9f7ff;box-shadow:0 0 0 1px #2b6f8a;z-index:6;pointer-events:none;opacity:0}',
      '.ko-blub-bubble[hidden]{display:none!important}',
      '@keyframes ko-blub-shoot{0%{opacity:.95;transform:translate(0,0) scale(.65)}35%{opacity:1}100%{opacity:0;transform:translate(var(--dx,-20px),var(--dy,-46px)) scale(1.3)}}',
      '@keyframes ko-blub-pop{0%{opacity:0;transform:translateX(-50%) translateY(4px) scale(.8)}40%{opacity:1;transform:translateX(-50%) translateY(-2px) scale(1.08)}100%{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}}',
      '.ko-scene-krill.ko-blubbing .ko-krill-speech{animation:ko-blub-pop .22s steps(4) both}',
      '.ko-scene-krill.ko-blubbing .ko-blub-bubble{animation:ko-blub-shoot .85s steps(8) both;animation-delay:calc(var(--i,0) * 45ms)}',
      'body.reduced-motion .ko-scene-krill.ko-blubbing .ko-blub-bubble,body.motion-off .ko-scene-krill.ko-blubbing .ko-blub-bubble,body.ko-effects-off .ko-scene-krill.ko-blubbing .ko-blub-bubble{animation:none!important;opacity:.9}',
      'body.reduced-motion .ko-scene-krill.ko-blubbing .ko-krill-speech,body.motion-off .ko-scene-krill.ko-blubbing .ko-krill-speech,body.ko-effects-off .ko-scene-krill.ko-blubbing .ko-krill-speech{animation:none!important}',
      '@media (prefers-reduced-motion: reduce){.ko-scene-krill.ko-blubbing .ko-blub-bubble,.ko-scene-krill.ko-blubbing .ko-krill-speech{animation:none!important}}',
      /* the Krillion's own level nameplate: attached above the sprite, with a
         mini KP progress bar in the same colours as the topbar KP bar */
      '.ko-krill-lv{position:absolute;left:50%;bottom:calc(100% + 4px);transform:translateX(-50%);z-index:4;display:flex;flex-direction:column;align-items:center;gap:2px;padding:2px 5px 3px;border:2px solid #164a6b;background:#061a2bee;color:#ffe89a;font-size:8px;line-height:10px;font-weight:700;letter-spacing:.5px;white-space:nowrap;pointer-events:none;image-rendering:pixelated;box-shadow:2px 2px 0 #001018}',
      '.ko-krill-lv[hidden]{display:none}',
      '.ko-krill-lv-text{color:#ffe89a}',
      '.ko-krill-kpbar{width:68px;height:5px;border:1px solid #2f6ea8;background:#02131f;overflow:hidden}',
      '.ko-krill-kpfill{display:block;height:100%;width:0;background:#7fe7ff}',
      '@keyframes ko-krill-lv-pop{0%{transform:translateX(-50%) scale(1)}35%{transform:translateX(-50%) scale(1.18)}100%{transform:translateX(-50%) scale(1)}}',
      '.ko-krill-lv.ko-krill-lv-pop{animation:ko-krill-lv-pop calc(0.45s * var(--ko-dur,1)) steps(4) both}',
      'body.reduced-motion .ko-krill-lv.ko-krill-lv-pop,body.motion-off .ko-krill-lv.ko-krill-lv-pop,body.ko-effects-off .ko-krill-lv.ko-krill-lv-pop{animation:none!important}',
      '@media (prefers-reduced-motion: reduce){.ko-krill-lv.ko-krill-lv-pop{animation:none!important}}',
      '.ko-kp-fx{position:absolute;inset:0;z-index:6;pointer-events:none;overflow:hidden}',
      '.ko-kp-fly,.ko-kp-plus{position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;font-size:11px;line-height:1;font-weight:700;color:#ffe89a;text-shadow:0 1px 0 #03121f,0 0 6px #7fe7ff88;will-change:transform,opacity}',
      '.ko-kp-plus{color:#7fe7ff}',
      '@keyframes ko-topbar-lv-pop{0%{transform:scale(1)}35%{transform:scale(1.22)}100%{transform:scale(1)}}',
      '.ko-lv.ko-kp-level-pop{animation:ko-topbar-lv-pop calc(0.45s * var(--ko-dur,1)) steps(4) both}',
      'body.reduced-motion .ko-lv.ko-kp-level-pop,body.motion-off .ko-lv.ko-kp-level-pop,body.ko-effects-off .ko-lv.ko-kp-level-pop{animation:none!important}',
      '@media (prefers-reduced-motion: reduce){.ko-lv.ko-kp-level-pop{animation:none!important}}',
      'body.reduced-motion .ko-kp-fx,body.motion-off .ko-kp-fx,body.ko-effects-off .ko-kp-fx{display:none!important}',
      '@media (prefers-reduced-motion: reduce){.ko-kp-fx{display:none!important}}',
      '.ko-buck-icon{color:#ffe14d}',
      '.ko-reward-note{display:block;width:100%;color:#9fc4e0;font-size:10px}',
      '.ko-crit-note{margin:4px 0 0;color:#ffe14d;font-size:11px;letter-spacing:1px}',
      '.ko-summary-crit{color:#ffe14d;font-size:10px;margin-left:4px}',
      '.ko-trail-face{background:repeating-linear-gradient(135deg,#0b2a3a 0 6px,#123d52 6px 12px);min-height:42px;border:1px solid #1b4a63}',
      /* motion: cheap transform animations only, off for reduced motion/effects off */
      '@keyframes ko-krill-bob{from{transform:translateY(-4px)}to{transform:translateY(5px)}}',
      '@keyframes ko-mouth-rise{0%{opacity:0;transform:translate(0,0) scale(1)}12%{opacity:.95}100%{opacity:0;transform:translate(-20px,-38px) scale(.35)}}',
      '@keyframes ko-swim{from{transform:translateX(-12px) translateY(-3px)}to{transform:translateX(18px) translateY(3px)}}',
      '@keyframes ko-bob{from{transform:translateY(-6px)}to{transform:translateY(8px)}}',
      '@keyframes ko-sway{from{transform:translateX(-6px) translateY(-4px)}to{transform:translateX(8px) translateY(4px)}}',
      '@keyframes ko-cross{from{transform:translateX(-4vw)}to{transform:translateX(12vw)}}',
      '@keyframes ko-breathe{from{opacity:.65}to{opacity:1}}',
      '@keyframes ko-fall{from{transform:translateY(0)}to{transform:translateY(50%)}}',
      '@keyframes ko-rise{from{transform:translateY(0)}to{transform:translateY(-50%)}}',
      '@keyframes ko-glow{from{opacity:calc(var(--ko-glow,0) * .65)}to{opacity:calc(var(--ko-glow,0) * 1)}}',
      '@keyframes ko-ping{0%{transform:scale(.35);opacity:.85}100%{transform:scale(5.5);opacity:0}}',
      '@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-boat{animation:ko-bob calc(6s * var(--ko-dur,1)) steps(8) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-buoy{animation:ko-bob calc(5s * var(--ko-dur,1)) steps(6) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-turtle-float{animation:ko-bob calc(7s * var(--ko-dur,1)) steps(8) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fish{animation:ko-swim calc(7s * var(--ko-dur,1)) steps(8) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fish2{animation:ko-swim calc(9s * var(--ko-dur,1)) steps(10) infinite alternate-reverse}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-jelly,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-jelly2,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-jelly3{animation:ko-bob calc(6s * var(--ko-dur,1)) steps(7) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-angler,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-squid{animation:ko-sway calc(7s * var(--ko-dur,1)) steps(8) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-whale{animation:ko-cross calc(26s * var(--ko-dur,1)) steps(20) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-eye{animation:ko-breathe calc(3.2s * var(--ko-dur,1)) steps(4) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-snow{animation:ko-fall calc(18s * var(--ko-dur,1)) linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-bubbles{animation:ko-rise calc(14s * var(--ko-dur,1)) linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-glow{animation:ko-glow calc(4s * var(--ko-dur,1)) steps(4) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-sonar::before,body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-sonar::after{animation:ko-ping calc(3s * var(--ko-dur,1)) steps(6) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-band{transition:background-color calc(.55s * var(--ko-dur,1)) linear}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-world{transition:transform calc(.7s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1)}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-ruler-marker{transition:transform calc(.55s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1)}}',
      '@media (prefers-reduced-motion: reduce){.ko-world,.ko-ruler-marker,.ko-band{transition:none}.ko-boat,.ko-buoy,.ko-turtle-float,.ko-fish,.ko-fish2,.ko-jelly,.ko-jelly2,.ko-jelly3,.ko-angler,.ko-squid,.ko-whale,.ko-eye,.ko-snow,.ko-bubbles,.ko-glow,.ko-sonar::before,.ko-sonar::after{animation:none}.ko-whale{left:4%}}',
      '@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-krill-bob{animation:ko-krill-bob calc(2.8s * var(--ko-dur,1)) steps(6) infinite alternate}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-mouth-bubble{animation:ko-mouth-rise calc(2.4s * var(--ko-dur,1)) steps(8) infinite;animation-delay:calc(var(--i,0)*-.4s*var(--ko-dur,1))}}',
      '@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-scene-krill{transition:top calc(.7s * var(--ko-dur,1)) cubic-bezier(.2,.7,.2,1)}}',
      'body.reduced-motion .ko-krill-bob,body.motion-off .ko-krill-bob,body.ko-effects-off .ko-krill-bob,body.reduced-motion .ko-mouth-bubble,body.motion-off .ko-mouth-bubble,body.ko-effects-off .ko-mouth-bubble{animation:none!important}',
      '@media (prefers-reduced-motion: reduce){.ko-krill-bob,.ko-mouth-bubble{animation:none!important}}',
      '@media (prefers-reduced-motion: reduce){.ko-scene-krill{transition:none}}',
      '@media (max-width: 900px){.ko-scene-krill{right:clamp(170px,23vw,210px)}}',
      '@media (max-width: 620px){.ko-scene-krill{right:68px;width:112px}}',
      '@media (max-width: 620px){.ko-overlay{--ko-ruler-w:60px}.ko-center{left:max(46px,env(safe-area-inset-left));right:66px}.ko-ruler{width:60px}.ko-ruler-label{right:16px}.ko-topbar-main{grid-template-columns:auto 1fr auto;gap:6px}.ko-chipbox{padding:4px 7px;font-size:10px}.ko-prompt{font-size:17px}}',
      '@media (max-height: 480px){.ko-card{padding:6px 8px}.ko-weirder{display:none}.ko-prompt{font-size:15px}.ko-summary-list{max-height:26vh}}'
      ,'@media (max-height: 820px){.ko-summary-list{max-height:19vh}}'
      ,'.ko-krill-hit{position:absolute;left:8%;top:14%;width:84%;height:60%;z-index:3;pointer-events:auto;cursor:pointer;background:transparent}'
      ,'.ko-krill-zzz{position:absolute;left:86%;top:-6%;z-index:5;pointer-events:none;color:#d9f7ff;font-weight:800;font-size:10px;line-height:1;text-shadow:0 1px 0 #03121f,0 0 6px #7fe7ff99;display:none}'
      ,'.ko-scene-krill.ko-krillion-sleep .ko-krill-zzz{display:block}'
      ,'.ko-krill-zzz .ko-zzz{position:absolute;left:0;top:0;opacity:.9}'
      ,'.ko-krill-zzz .z2{left:7px;top:-7px;font-size:8px;opacity:.75}'
      ,'.ko-krill-zzz .z3{left:12px;top:-13px;font-size:6px;opacity:.55}'
      ,'@keyframes ko-zzz-float{0%{transform:translate(0,4px);opacity:.25}45%{opacity:.95}100%{transform:translate(5px,-10px);opacity:0}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-krillion-sleep .ko-krill-zzz .ko-zzz{animation:ko-zzz-float calc(2.4s * var(--ko-dur,1)) steps(6) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-krillion-sleep .ko-krill-zzz .z2{animation-delay:calc(.5s * var(--ko-dur,1))}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-krillion-sleep .ko-krill-zzz .z3{animation-delay:calc(1s * var(--ko-dur,1))}}'
      ,'.ko-scene-krill.ko-krillion-sleep .ko-krill-bob{animation-duration:calc(5.6s * var(--ko-dur,1))}'
      ,'.ko-scene-krill.ko-krillion-sleep .ko-mouth-bubble{animation-play-state:paused!important;opacity:.25}'
      ,'.ko-scene-krill.ko-krillion-sleep .ko-scene-trail{animation-play-state:paused!important;opacity:.55}'
      ,'.ko-scene-krill.ko-krillion-sleep .ko-eye{transform:scaleY(.12);opacity:.8;filter:brightness(.25)}'
      ,'@keyframes ko-krill-wake{0%{transform:translateY(2px) scale(1)}40%{transform:translateY(-5px) scale(1.04)}100%{transform:translateY(0) scale(1)}}'
      ,'.ko-scene-krill.ko-krillion-wake{animation:ko-krill-wake calc(.45s * var(--ko-dur,1)) steps(4) both}'
      ,'body.reduced-motion .ko-scene-krill.ko-krillion-wake,body.motion-off .ko-scene-krill.ko-krillion-wake,body.ko-effects-off .ko-scene-krill.ko-krillion-wake{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-scene-krill.ko-krillion-wake{animation:none!important}.ko-krillion-sleep .ko-krill-zzz .ko-zzz{animation:none!important}}'
      ,'body.reduced-motion .ko-scene-krill.ko-krillion-sleep .ko-krill-zzz .ko-zzz,body.motion-off .ko-scene-krill.ko-krillion-sleep .ko-krill-zzz .ko-zzz,body.ko-effects-off .ko-scene-krill.ko-krillion-sleep .ko-krill-zzz .ko-zzz{animation:none!important}'
      ,'.ko-gate-toast{position:fixed;left:50%;top:18%;transform:translate(-50%,-8px);z-index:2147483600;max-width:min(90vw,420px);padding:9px 14px;border:2px solid #ffe89a;border-radius:6px;background:#04121f;color:#ffe89a;font:700 13px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace;text-align:center;box-shadow:0 8px 24px #000a;opacity:0;transition:opacity .18s,transform .18s;pointer-events:none}'
      ,'.ko-gate-toast.ko-show{opacity:1;transform:translate(-50%,0)}'
      ,'.ko-interest-line{display:block;color:#9fc4e0;font-size:9px;line-height:12px;letter-spacing:.2px}'
      ,'.ko-krill-interest{font-size:7px;line-height:9px;letter-spacing:0;color:#9fc4e0;font-weight:600}'
      ,'.ko-krill-interest[hidden]{display:none}'
      ,'.ko-sleep-state{color:#ffe89a}'
      ,'.ko-friends{position:absolute;right:clamp(78px,15vw,240px);top:33vh;width:clamp(128px,15vw,180px);height:120px;z-index:2;pointer-events:none}'
      ,'.ko-friends[hidden]{display:none}'
      ,'.ko-friend{position:absolute;width:38px;height:38px;image-rendering:pixelated;pointer-events:none}'
      ,'.ko-friend[hidden]{display:none}'
      ,'.ko-friend-fish{left:-22%;top:34%}'
      ,'.ko-friend-shrimp{left:-10%;top:68%}'
      ,'.ko-friend-crab{left:18%;top:84%}'
      ,'.ko-friend-jelly{left:72%;top:-8%}'
      ,'.ko-friend-turtle{left:84%;top:56%}'
      ,'.ko-friend-fx{position:absolute;width:0;height:0;pointer-events:none;z-index:1}'
      ,'.ko-friend-fx[hidden]{display:none}'
      ,'.ko-fx-fish{left:-22%;top:34%}'
      ,'.ko-fx-shrimp{left:-10%;top:68%}'
      ,'.ko-fx-crab{left:18%;top:84%}'
      ,'.ko-fx-jelly{left:72%;top:-8%}'
      ,'.ko-fx-turtle{left:84%;top:56%}'
      ,'.ko-fx-dot{position:absolute;display:block;pointer-events:none}'
      ,'.ko-fx-wake{left:-14px;top:17px;width:12px;height:3px;background:#bff6ff;box-shadow:0 5px 0 #7fe7ff}'
      ,'.ko-fx-wake.b{top:23px;left:-20px;width:8px;height:2px;background:#7fe7ff}'
      ,'.ko-fx-push-bubble{left:-4px;top:8px;width:5px;height:5px;border:1px solid #d9f7ff;border-radius:50%;background:#7fe7ff55}'
      ,'.ko-fx-bubble{left:8px;top:12px;width:5px;height:5px;border:1px solid #d9f7ff;border-radius:50%;background:#7fe7ff44}'
      ,'.ko-fx-bubble.b{left:20px;top:18px;width:3px;height:3px}'
      ,'.ko-fx-bubble.c{left:12px;top:4px;width:4px;height:4px}'
      ,'.ko-fx-light{left:2px;top:2px;width:34px;height:34px;background:#7fe7ff;opacity:.18}'
      ,'.ko-fx-gem{left:14px;top:-8px;width:9px;height:9px;background:#7fe7ff;border:1px solid #d9f7ff;box-shadow:0 0 7px #7fe7ff;transform:rotate(45deg)}'
      ,'.ko-fx-gem-shine{left:6px;top:-4px;width:3px;height:3px;background:#fff6b8;box-shadow:0 0 4px #fff6b8}'
      ,'.ko-fx-gem-shine.b{left:24px;top:2px}'
      ,'.ko-fx-spark{left:12px;top:10px;width:3px;height:3px;background:#fff6b8;box-shadow:0 -4px 0 #fff6b8,0 4px 0 #fff6b8,-4px 0 0 #fff6b8,4px 0 0 #fff6b8}'
      ,'.ko-fx-spark.b{left:24px;top:2px;transform:scale(.7)}'
      ,'.ko-fx-spark.c{left:4px;top:22px;transform:scale(.6)}'
      ,'.ko-fx-escort{left:-18px;top:12px;width:20px;height:14px;border:2px solid transparent;border-bottom-color:#7fe7ff;border-left-color:#7fe7ff;border-radius:50%;opacity:.55}'
      ,'.ko-fx-escort.b{left:16px;top:22px;width:14px;height:10px;border-bottom-color:#bff6ff;border-left-color:transparent;border-right-color:#bff6ff;border-radius:50%;opacity:.35}'
      ,'@keyframes ko-friend-push{0%{transform:translate(-5px,2px)}50%{transform:translate(3px,-1px)}100%{transform:translate(-2px,2px)}}'
      ,'@keyframes ko-friend-bubble{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}'
      ,'@keyframes ko-friend-gem{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px) rotate(-2deg)}}'
      ,'@keyframes ko-friend-spark{0%,100%{transform:translateY(0) scale(1)}50%{transform:translateY(-3px) scale(1.06)}}'
      ,'@keyframes ko-friend-escort{0%,100%{transform:translateX(3px)}50%{transform:translateX(-4px)}}'
      ,'@keyframes ko-fx-wake{0%{opacity:.85;transform:translateX(0)}100%{opacity:0;transform:translateX(-16px)}}'
      ,'@keyframes ko-fx-bubble{0%{opacity:.9;transform:translateY(0) scale(.7)}100%{opacity:0;transform:translateY(-20px) scale(1.25)}}'
      ,'@keyframes ko-fx-light{0%,100%{opacity:.12}50%{opacity:.36}}'
      ,'@keyframes ko-fx-gem{0%,100%{opacity:.85;transform:rotate(45deg) scale(.9)}50%{opacity:1;transform:rotate(45deg) scale(1.18)}}'
      ,'@keyframes ko-fx-shine{0%,100%{opacity:0}50%{opacity:1}}'
      ,'@keyframes ko-fx-spark{0%,100%{opacity:0;transform:scale(.4) rotate(0)}50%{opacity:1;transform:scale(1.35) rotate(45deg)}}'
      ,'@keyframes ko-fx-escort{0%{opacity:.2;transform:translateX(4px)}50%{opacity:.8;transform:translateX(-4px)}100%{opacity:.2;transform:translateX(4px)}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-friend-fish{animation:ko-friend-push calc(1.6s * var(--ko-dur,1)) steps(4) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-friend-shrimp{animation:ko-friend-bubble calc(2.4s * var(--ko-dur,1)) steps(4) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-friend-crab{animation:ko-friend-gem calc(2.1s * var(--ko-dur,1)) steps(4) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-friend-jelly{animation:ko-friend-spark calc(1.9s * var(--ko-dur,1)) steps(4) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-friend-turtle{animation:ko-friend-escort calc(2.6s * var(--ko-dur,1)) steps(4) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-wake{animation:ko-fx-wake calc(1.1s * var(--ko-dur,1)) linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-push-bubble{animation:ko-fx-bubble calc(1.7s * var(--ko-dur,1)) linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-bubble{animation:ko-fx-bubble calc(1.8s * var(--ko-dur,1)) linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-bubble.b{animation-delay:calc(.4s * var(--ko-dur,1))}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-bubble.c{animation-delay:calc(.8s * var(--ko-dur,1))}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-light{animation:ko-fx-light calc(1.4s * var(--ko-dur,1)) steps(3) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-gem{animation:ko-fx-gem calc(1.3s * var(--ko-dur,1)) steps(4) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-gem-shine{animation:ko-fx-shine calc(1.6s * var(--ko-dur,1)) steps(3) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-gem-shine.b{animation-delay:calc(.7s * var(--ko-dur,1))}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-spark{animation:ko-fx-spark calc(1.2s * var(--ko-dur,1)) steps(4) infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-spark.b{animation-delay:calc(.35s * var(--ko-dur,1))}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-spark.c{animation-delay:calc(.7s * var(--ko-dur,1))}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-escort{animation:ko-fx-escort calc(2.2s * var(--ko-dur,1)) linear infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-fx-escort.b{animation-delay:calc(.6s * var(--ko-dur,1))}}'
      ,'body.reduced-motion .ko-friend,body.motion-off .ko-friend,body.ko-effects-off .ko-friend,body.reduced-motion .ko-friend-fx .ko-fx-dot,body.motion-off .ko-friend-fx .ko-fx-dot,body.ko-effects-off .ko-friend-fx .ko-fx-dot{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-friend,.ko-friend-fx .ko-fx-dot{animation:none!important}}'
      ,'.ko-streak{display:flex;align-items:center;gap:4px}'
      ,'.ko-streak[hidden]{display:none}'
      ,'.ko-streak-value{color:#7fe7ff;font-weight:800}'
      ,'.ko-streak[data-streak="0"] .ko-streak-value{color:#9fc4e0}'
      ,'@keyframes ko-streak-pop{0%{transform:scale(1)}40%{transform:scale(1.18)}100%{transform:scale(1)}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-streak[data-streak]:not([data-streak="0"]){animation:ko-streak-pop calc(0.35s * var(--ko-dur,1)) steps(3) both}}'
      ,'body.reduced-motion .ko-streak,body.motion-off .ko-streak,body.ko-effects-off .ko-streak{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-streak{animation:none!important}}'
      ,'.ko-ask.ko-boss{border-color:#ff4fd8;box-shadow:0 0 0 2px #ff4fd855,0 0 18px #ff4fd844}'
      ,'.ko-boss-banner{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:4px 0;padding:5px 7px;border:2px solid #ff4fd8;background:#240a2a;color:#ffd6f4}'
      ,'.ko-boss-title{font-size:11px;letter-spacing:1px;color:#ff4fd8}'
      ,'.ko-boss-label{font-size:10px;padding:1px 5px;border:1px solid #ffe14d;color:#ffe14d}'
      ,'.ko-boss-note{font-size:9px;color:#ffd6f4}'
      ,'@keyframes ko-boss-frame{0%{box-shadow:0 0 0 2px #ff4fd855,0 0 10px #ff4fd844}100%{box-shadow:0 0 0 2px #ff4fd8aa,0 0 24px #ff4fd888}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-ask.ko-boss{animation:ko-boss-frame calc(1.4s * var(--ko-dur,1)) steps(4) infinite alternate}}'
      ,'body.reduced-motion .ko-ask.ko-boss,body.motion-off .ko-ask.ko-boss,body.ko-effects-off .ko-ask.ko-boss{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-ask.ko-boss{animation:none!important}}'
      ,'.ko-event-banner{display:flex;align-items:center;gap:7px;margin:4px 0;padding:4px 6px;border:1px solid #2f6ea8;background:#041a2b;color:#d9f7ff;font-size:10px;line-height:13px}'
      ,'.ko-event-art{position:relative;flex:0 0 22px;width:22px;height:22px;background:#02131f;border:1px solid #164a6b;overflow:hidden}'
      ,'.ko-event-px{position:absolute;inset:0}'
      ,'.ko-event-art-chest .ko-event-px::before{content:"";position:absolute;left:4px;top:7px;width:12px;height:8px;background:#c98a12;box-shadow:0 0 0 1px #ffe14d,0 3px 0 #7a5307}'
      ,'.ko-event-art-chest .ko-event-px::after{content:"";position:absolute;left:9px;top:9px;width:2px;height:4px;background:#7fe7ff}'
      ,'.ko-event-art-whale .ko-event-px::before{content:"";position:absolute;left:3px;top:7px;width:13px;height:8px;background:#3b8fd4;box-shadow:3px -3px 0 #3b8fd4,-2px 2px 0 #3b8fd4}'
      ,'.ko-event-art-whale .ko-event-px::after{content:"";position:absolute;left:15px;top:4px;width:4px;height:4px;background:#bfe6ff}'
      ,'.ko-event-art-urchin .ko-event-px::before{content:"";position:absolute;left:7px;top:7px;width:8px;height:8px;background:#b06bff;box-shadow:0 -3px 0 #b06bff,0 3px 0 #b06bff,-3px 0 0 #b06bff,3px 0 0 #b06bff}'
      ,'.ko-event-art-oldmap .ko-event-px::before{content:"";position:absolute;left:4px;top:5px;width:13px;height:11px;background:#e8d8a8;box-shadow:inset 0 0 0 1px #8a6b3a}'
      ,'.ko-event-art-oldmap .ko-event-px::after{content:"";position:absolute;left:7px;top:9px;width:2px;height:2px;background:#c0392b;box-shadow:4px -2px 0 #c0392b,2px 3px 0 #c0392b}'
      ,'.ko-event-text{font-size:10px;line-height:13px}'
      ,'.ko-daily-bonus{color:#ffe14d;font-size:10px;margin:3px 0}'
      ,'.ko-friends-line{display:flex;flex-wrap:wrap;gap:2px;margin:3px 0 0;font-size:9px;line-height:12px;color:#9fc4e0}'
      ,'.ko-friends-label{color:#7fe7ff}'
      ,'.ko-ach-toast{position:absolute;left:50%;top:12%;transform:translateX(-50%);z-index:9;max-width:min(88%,420px);padding:6px 10px;border:2px solid #ffe14d;background:#04121f;color:#ffe89a;font-size:11px;line-height:15px;text-align:center;box-shadow:0 4px 14px #000a;pointer-events:none}'
      ,'.ko-ach-toast[hidden]{display:none}'
      ,'@keyframes ko-ach-toast{0%{transform:translate(-50%,-8px);opacity:0}15%{transform:translate(-50%,0);opacity:1}85%{opacity:1}100%{opacity:0}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-ach-toast.ko-show{animation:ko-ach-toast calc(4.2s * var(--ko-dur,1)) steps(12) both}}'
      ,'body.reduced-motion .ko-ach-toast,body.motion-off .ko-ach-toast,body.ko-effects-off .ko-ach-toast{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-ach-toast{animation:none!important}}'
      ,'.ko-collection{position:absolute;left:0;right:0;top:var(--ko-hud-bottom,0px);bottom:0;z-index:8;display:flex;flex-direction:column;background:#03121ff2;color:#d9f7ff;padding:10px 12px 12px;overflow:hidden;pointer-events:auto}'
      ,'.ko-collection[hidden]{display:none}'
      ,'.ko-collection-head{display:flex;align-items:center;justify-content:space-between;gap:8px;flex:0 0 auto;margin-bottom:6px}'
      ,'.ko-collection-body{overflow-y:auto;flex:1 1 auto;display:flex;flex-direction:column;gap:8px;padding-right:2px}'
      ,'.ko-collection-preview{display:flex;align-items:center;gap:10px;border:1px solid #2f6ea8;background:#041a2b;padding:6px 8px;flex:0 0 auto}'
      ,'.ko-collection-art{position:relative;flex:0 0 auto;width:96px;height:96px;display:flex;align-items:center;justify-content:center}'
      ,'.ko-collection-art .ko-avatar{max-width:100%;max-height:100%;width:auto;height:auto;image-rendering:pixelated}'
      ,'.ko-collection-prev-trail{position:absolute;inset:8px;z-index:-1;opacity:.8}'
      ,'.ko-collection-info{display:flex;flex-direction:column;gap:3px;min-width:0}'
      ,'.ko-collection-prev-label{color:#7fe7ff;font-size:10px}'
      ,'.ko-collection-filters{display:flex;flex-wrap:wrap;align-items:center;gap:4px;flex:0 0 auto;margin:0 0 6px}'
      ,'.ko-collection-filter-label{font-size:9px;color:#7fe7ff;text-transform:uppercase;letter-spacing:.5px}'
      ,'.ko-collection-filters .ko-btn{font-size:9px;padding:2px 6px;min-height:0}'
      ,'.ko-collection-sorts{margin:-4px 0 6px}'
      ,'.ko-collection-record{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;border:1px solid #164a6b;background:#041a2b;padding:4px 8px;font-size:9px;line-height:12px;flex:0 0 auto}'
      ,'.ko-collection-stats{border-color:#1d5d7f;background:#031524}'
      ,'.ko-record-title{color:#ffe89a;font-size:10px;margin-right:2px}'
      ,'.ko-record-item{color:#9fc4e0}'
      ,'.ko-filter-on{background:#0d4a6b!important;border-color:#7fe7ff!important;color:#fff!important}'
      ,'.ko-collection-section{display:flex;flex-direction:column;gap:4px;position:relative}'
      ,'.ko-collection-section[hidden]{display:none}'
      ,'.ko-collection-section>.ko-reqs-title{margin:0;color:#7fe7ff;font-size:11px;letter-spacing:1px}'
      ,'.ko-collection-count{position:absolute;top:0;right:0;font-size:9px;color:#9fc4e0}'
      ,'.ko-collection-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px}'
      ,'.ko-collection-card{min-height:120px;padding:4px;display:flex;flex-direction:column;align-items:center;gap:3px;border:1px solid #164a6b;background:#062235;color:#d9f7ff}'
      ,'.ko-collection-card[data-locked="true"]{opacity:.72;filter:grayscale(.55)}'
      ,'.ko-collection-card[data-worn="true"]{border-color:#ffe14d;box-shadow:0 0 0 1px #ffe14d55}'
      ,'.ko-collection-face{width:100%;min-height:64px;display:flex;align-items:center;justify-content:center;position:relative;background:#02131f}'
      ,'.ko-collection-face .ko-avatar{max-width:100%;max-height:64px;width:auto;height:auto;image-rendering:pixelated}'
      ,'.ko-collection-trail-face{position:absolute;inset:4px;min-height:0;opacity:.7;z-index:-1}'
      ,'.ko-collection-card .ko-skin-name{font-size:9px;line-height:11px;text-align:center;color:#ffe89a}'
      ,'.ko-collection-card .ko-skin-price{font-size:10px;color:#9fc4e0}'
      ,'.ko-collection-card .ko-skin-state{font-size:9px;color:#7fe7ff;text-align:center}'
      ,'.ko-collection-card .ko-btn{font-size:9px;padding:3px 5px;min-height:0}'
      ,'.ko-friend-card,.ko-ach-card{display:flex;flex-direction:column;gap:2px;border:1px solid #164a6b;background:#041a2b;padding:4px 6px;font-size:9px;line-height:12px}'
      ,'.ko-friend-card[data-unlocked="false"]{opacity:.62}'
      ,'.ko-friend-name,.ko-ach-name{color:#ffe89a;font-size:10px}'
      ,'.ko-friend-passive,.ko-friend-state,.ko-ach-desc,.ko-ach-state{color:#9fc4e0}'
      ,'.ko-friend-progress,.ko-ach-progress{display:flex;align-items:center;gap:4px;margin-top:2px}'
      ,'.ko-friend-track,.ko-ach-track{flex:1 1 auto;height:5px;background:#0b2f46;border:1px solid #164a6b;overflow:hidden}'
      ,'.ko-friend-fill,.ko-ach-fill{display:block;height:100%;background:#7fe7ff}'
      ,'.ko-friend-pct,.ko-ach-pct{font-size:8px;color:#9fc4e0;min-width:26px;text-align:right}'
      ,'.ko-friend-card[data-unlocked="true"] .ko-friend-state,.ko-collection-ach[data-unlocked="true"] .ko-ach-state{color:#7fe7ff}'
      ,'.ko-collection-ach[data-unlocked="false"]{opacity:.62}'
      ,'.ko-streak-pips{display:inline-flex;align-items:center;gap:2px;margin-left:3px}'
      ,'.ko-streak-pips i{display:block;width:4px;height:4px;border-radius:50%;background:#123a52;box-shadow:inset 0 0 0 1px #1e5c7f}'
      ,'.ko-streak-pips i.ko-on{background:#ffe14d;box-shadow:0 0 3px #ffe14d}'
      ,'.ko-scene-event{position:absolute;left:clamp(16px,7vw,110px);top:32vh;z-index:2;width:44px;height:44px;display:flex;align-items:center;justify-content:center;pointer-events:none}'
      ,'.ko-scene-event[hidden]{display:none}'
      ,'.ko-scene-event .ko-event-art{flex:0 0 22px;transform:scale(2);transform-origin:center;image-rendering:pixelated;box-shadow:0 0 0 1px #1e5c7f,0 0 10px #7fe7ff44}'
      ,'@keyframes ko-event-float{0%,100%{transform:scale(2) translateY(0)}50%{transform:scale(2) translateY(-3px)}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-scene-event .ko-event-art{animation:ko-event-float calc(3s * var(--ko-dur,1)) ease-in-out infinite}}'
      ,'body.reduced-motion .ko-scene-event .ko-event-art,body.motion-off .ko-scene-event .ko-event-art,body.ko-effects-off .ko-scene-event .ko-event-art{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-scene-event .ko-event-art{animation:none!important}}'
      ,'@keyframes ko-event-whale{0%,100%{transform:scale(2) translate(0,0)}50%{transform:scale(2) translate(4px,-2px)}}'
      ,'@keyframes ko-event-chest{0%,100%{transform:scale(2) translateY(0);filter:brightness(1)}50%{transform:scale(2) translateY(-2px);filter:brightness(1.35)}}'
      ,'@keyframes ko-event-urchin{0%,100%{transform:scale(2) rotate(0deg)}50%{transform:scale(2) rotate(12deg)}}'
      ,'@keyframes ko-event-oldmap{0%,100%{transform:scale(2) rotate(-3deg)}50%{transform:scale(2) rotate(3deg) translateY(-2px)}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-scene-event[data-event="whale"] .ko-event-art{animation-name:ko-event-whale}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-scene-event[data-event="chest"] .ko-event-art{animation-name:ko-event-chest}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-scene-event[data-event="urchin"] .ko-event-art{animation-name:ko-event-urchin}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-scene-event[data-event="oldmap"] .ko-event-art{animation-name:ko-event-oldmap}}'
      ,'.ko-scene-event[data-event="whale"] .ko-event-art{box-shadow:0 0 0 1px #2f6f9e,0 0 10px #7fe7ff44}'
      ,'.ko-scene-event[data-event="chest"] .ko-event-art{box-shadow:0 0 0 1px #8a6b1a,0 0 10px #ffe14d44}'
      ,'.ko-scene-event[data-event="urchin"] .ko-event-art{box-shadow:0 0 0 1px #6a3a9e,0 0 10px #b06bff44}'
      ,'.ko-scene-event[data-event="oldmap"] .ko-event-art{box-shadow:0 0 0 1px #7a5f33,0 0 10px #e8d8a844}'
      ,'.ko-boss-crown{display:inline-flex;align-items:center;justify-content:center;width:18px;height:16px;flex:0 0 18px}'
      ,'.ko-boss-crown-px{display:block;width:12px;height:8px;background:#ffe14d;box-shadow:0 -3px 0 -1px #ffe14d,0 4px 0 #b58a14,4px 0 0 #ffe14d,-4px 0 0 #ffe14d}'
      ,'@keyframes ko-boss-crown-glow{0%,100%{filter:brightness(1)}50%{filter:brightness(1.35)}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-boss-crown{animation:ko-boss-crown-glow calc(1.2s * var(--ko-dur,1)) steps(3) infinite alternate}}'
      ,'body.reduced-motion .ko-boss-crown,body.motion-off .ko-boss-crown,body.ko-effects-off .ko-boss-crown{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-boss-crown{animation:none!important}}'
      ,'.ko-event-tally{display:flex;flex-wrap:wrap;align-items:center;gap:4px;margin:4px 0;padding:4px 6px;border:1px solid #1b4a63;background:#041a2b;font-size:9px;line-height:12px}'
      ,'.ko-event-tally-title{color:#ffe89a;font-size:10px;margin-right:2px}'
      ,'.ko-event-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid #164a6b;background:#06243a;padding:2px 5px;color:#eaf7ff}'
      ,'.ko-event-chip .ko-event-art{flex:0 0 22px}'
      ,'.ko-event-chip-count{color:#ffe14d}'
      ,'.ko-collection-next{margin:2px 0 4px;padding:3px 6px;border:1px solid #164a6b;background:#041a2b;color:#bfe6ff;font-size:9px;line-height:12px}'
      ,'.ko-collection-events .ko-collection-grid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}'
      ,'.ko-event-card{display:flex;align-items:center;gap:6px;border:1px solid #164a6b;background:#041a2b;padding:5px 7px;font-size:9px;line-height:12px}'
      ,'.ko-event-copy{display:flex;flex-direction:column;gap:1px;min-width:0}'
      ,'.ko-event-name{color:#ffe89a;font-size:10px}'
      ,'.ko-event-desc{color:#9fc4e0}'
      ,'.ko-streak-max .ko-streak-value{color:#ffe14d;text-shadow:0 0 4px #ffe14d88}'
      ,'@keyframes ko-streak-max-pulse{0%,100%{box-shadow:0 0 3px #ffe14d;opacity:1}50%{box-shadow:0 0 7px #ffe14d;opacity:.85}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-streak-pips[data-max="true"] i.ko-on{animation:ko-streak-max-pulse calc(1.4s * var(--ko-dur,1)) ease-in-out infinite}}'
      ,'body.reduced-motion .ko-streak-pips[data-max="true"] i.ko-on,body.motion-off .ko-streak-pips[data-max="true"] i.ko-on,body.ko-effects-off .ko-streak-pips[data-max="true"] i.ko-on{animation:none!important}'
      ,'@media (prefers-reduced-motion: reduce){.ko-streak-pips[data-max="true"] i.ko-on{animation:none!important}}'
      ,'.ko-event-today{color:#ffe14d;font-size:8px;line-height:10px;font-weight:700}'
      ,'.ko-event-card[data-event="chest"]{border-color:#8a6b1a;box-shadow:inset 0 0 0 1px #ffe14d22}'
      ,'.ko-event-card[data-event="whale"]{border-color:#2f6f9e;box-shadow:inset 0 0 0 1px #7fe7ff22}'
      ,'.ko-event-card[data-event="urchin"]{border-color:#6a3a9e;box-shadow:inset 0 0 0 1px #b06bff22}'
      ,'.ko-event-card[data-event="oldmap"]{border-color:#7a5f33;box-shadow:inset 0 0 0 1px #e8d8a822}'
      ,'.ko-streak-pips[data-max="true"] i.ko-on{background:#ffe14d;box-shadow:0 0 4px #ffe14d}'
      ,'.ko-entry-streak{color:#ffe89a;font-size:10px;line-height:13px;margin:2px 0;font-weight:700}'
      ,'.ko-collection-search-row{margin:-4px 0 6px;gap:6px;flex-wrap:wrap}'
      ,'.ko-collection-search{flex:1 1 120px;min-width:0;padding:4px 7px;border:1px solid #1b4a63;background:#041a2b;color:#eaf7ff;font:inherit;font-size:10px;line-height:14px}'
      ,'.ko-collection-search::placeholder{color:#7fa7c4}'
      ,'.ko-collection-search:focus{outline:1px solid #7fe7ff;outline-offset:1px}'
      ,'.ko-collection-empty{margin:6px 0;color:#bfe6ff}'
      ,'.ko-collection-progress{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;margin:4px 0 6px;padding:5px 7px;border:1px solid #1b4a63;background:#041a2b;font-size:9px;line-height:12px}'
      ,'.ko-progress-title{color:#ffe89a;font-size:10px}'
      ,'.ko-progress-track{flex:1 1 100px;height:6px;border:1px solid #164a6b;background:#02101c;overflow:hidden}'
      ,'.ko-progress-fill{display:block;height:100%;background:#7fe7ff}'
      ,'.ko-progress-text{color:#eaf7ff}'
      ,'.ko-progress-ach{color:#bfe6ff}'
      ,'.ko-boss-banner[data-boss="tide-warden"]{border-color:#4fc3ff;background:#06243a;color:#d6f4ff}'
      ,'.ko-boss-banner[data-boss="tide-warden"] .ko-boss-title{color:#4fc3ff}'
      ,'.ko-boss-banner[data-boss="tide-warden"] .ko-boss-note{color:#d6f4ff}'
      ,'.ko-boss-banner[data-boss="abyss-sovereign"]{border-color:#b06bff;background:#1b0a2a;color:#ead6ff}'
      ,'.ko-boss-banner[data-boss="abyss-sovereign"] .ko-boss-title{color:#b06bff}'
      ,'.ko-boss-banner[data-boss="abyss-sovereign"] .ko-boss-note{color:#ead6ff}'
      ,'.ko-boss-banner[data-boss="krill-emperor"]{border-color:#ffb347;background:#2a1a06;color:#ffe9c9}'
      ,'.ko-boss-banner[data-boss="krill-emperor"] .ko-boss-title{color:#ffb347}'
      ,'.ko-boss-banner[data-boss="krill-emperor"] .ko-boss-note{color:#ffe9c9}'
      ,'.ko-set-chip{border-color:#2f8f7f;background:#062a27;color:#bff5e6;gap:4px}'
      ,'.ko-set-chip[hidden]{display:none}'
      ,'.ko-result-note{margin:2px 0;color:#ffe89a;font-size:10px;line-height:13px}'
      ,'.ko-result-notes{margin:2px 0;color:#ffe89a;font-size:10px;line-height:13px}'
      ,'.ko-dive-pack{pointer-events:auto;margin:7px 0;border:1px solid #164a6b;border-radius:4px;background:#041a2b;color:#eaf7ff;font-size:10px;line-height:13px}'
      ,'.ko-dive-pack-summary{cursor:pointer;padding:5px 7px;color:#ffe89a;font-weight:700;letter-spacing:.04em;user-select:none}'
      ,'.ko-dive-pack-body{padding:0 7px 7px}'
      ,'.ko-pack-hint{margin:3px 0 6px}'
      ,'.ko-pack-message{margin:3px 0 6px;color:#9fe8ff}'
      ,'.ko-pack-box{margin:5px 0;padding:5px 6px;border:1px solid #164a6b;background:#062235}'
      ,'.ko-pack-title{display:block;margin-bottom:3px;color:#ffe89a;font-size:10px;line-height:13px}'
      ,'.ko-pack-line{margin:3px 0;color:#eaf7ff}'
      ,'.ko-pack-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin:4px 0}'
      ,'.ko-pack-button{padding:3px 6px;font-size:9px;line-height:12px}'
      ,'.ko-pack-input{width:105px;min-width:0;padding:3px 5px;border:1px solid #2f8f7f;background:#02101c;color:#eaf7ff;font:inherit;font-size:10px}'
      ,'.ko-powerup-row{display:flex;gap:4px;flex-wrap:wrap;margin:4px 0}'
      ,'.ko-powerup{padding:3px 5px;font-size:9px;line-height:12px}'
      ,'.ko-powerup-active{border-color:#ffe14d!important;color:#ffe89a!important;box-shadow:0 0 0 1px #ffe14d44}'
      ,'.ko-pack-track{height:5px;margin-top:4px;border:1px solid #164a6b;background:#02101c;overflow:hidden}'
      ,'.ko-pack-fill{display:block;height:100%;background:#7fe7ff}'
      ,'.ko-golden-question{margin:5px 0;padding:4px 6px;border:1px solid #ffe14d;background:#2a1a06;color:#ffe89a;font-size:10px;line-height:13px;box-shadow:0 0 5px #ffe14d44}'
      ,'.ko-golden-pending{color:#ffe89a}'
      ,'.ko-pass-claimed{display:inline-block;padding:2px 5px;border:1px solid #2f8f6f;background:#062a20;color:#9fe8c0;font-size:9px;line-height:12px}'
      ,'.ko-badge-grid{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}'
      ,'.ko-badge{padding:2px 5px;border:1px solid #164a6b;background:#02101c;font-size:9px;line-height:12px}'
      ,'.ko-badge-on{border-color:#ffe14d;color:#ffe89a;background:#2a1a06}'
      ,'.ko-badge-off{color:#5d7f96}'
      ,'.ko-shop-daily{display:inline-block;padding:1px 4px;border:1px solid #ffe14d;background:#2a1a06;color:#ffe89a;font-size:9px;line-height:12px;font-weight:700}'
      ,'.ko-shop-was{color:#8fb3c9;text-decoration:line-through;font-size:9px}'
      ,'.ko-end-pack-note{margin:3px 0;color:#ffe89a;font-size:10px;line-height:13px}'
      ,'.ko-oceanic-wave{display:inline-flex;gap:2px;margin-left:5px;vertical-align:middle}'
      ,'.ko-oceanic-wave i{display:block;width:3px;height:7px;border-radius:1px;background:#7fe7ff;transform-origin:50% 100%;animation:ko-oceanic-wave calc(.9s * var(--ko-dur,1)) ease-in-out infinite}'
      ,'.ko-oceanic-wave i:nth-child(2){animation-delay:calc(.15s * var(--ko-dur,1))}'
      ,'.ko-oceanic-wave i:nth-child(3){animation-delay:calc(.3s * var(--ko-dur,1))}'
      ,'@keyframes ko-oceanic-wave{0%,100%{transform:scaleY(.55)}50%{transform:scaleY(1)}}'
      ,'.ko-clock.ko-frozen{border-color:#9fe8ff;box-shadow:0 0 0 2px #7fe7ff66,inset 0 0 8px #7fe7ff88}'
      ,'.ko-clock-frost{position:absolute;inset:-5px;border:2px solid #9fe8ff;border-radius:50%;overflow:visible;pointer-events:none;background:linear-gradient(180deg,#d9f7ffcc 0%,#7fe7ff55 38%,transparent 72%);animation:ko-frost-shimmer calc(.45s * var(--ko-dur,1)) steps(3) 2 alternate}'
      ,'.ko-clock-ice{position:absolute;left:50%;bottom:-11px;width:32px;height:5px;margin-left:-16px;border:1px solid #e6fbff;border-radius:2px;background:#7fe7ff;box-shadow:0 0 6px #7fe7ff}'
      ,'.ko-clock-shimmer{position:absolute;inset:2px;border-radius:50%;background:linear-gradient(120deg,transparent 25%,#e6fbffdd 45%,#9fe8ff99 55%,transparent 75%);animation:ko-frost-shimmer calc(.4s * var(--ko-dur,1)) linear 2}'
      ,'.ko-clock-flakes{position:absolute;left:50%;top:50%;width:0;height:0;pointer-events:none}'
      ,'.ko-clock-flake{position:absolute;left:-4px;top:-6px;font-style:normal;font-size:9px;line-height:11px;color:#e6fbff;text-shadow:0 0 4px #7fe7ff;animation:ko-flake calc(.7s * var(--ko-dur,1)) steps(4) 1 both}'
      ,'.ko-clock-frost[hidden],.ko-clock-flakes[hidden],.ko-clock-freeze[hidden]{display:none}'
      ,'.ko-clock-freeze{position:absolute;left:50%;bottom:-22px;transform:translateX(-50%);z-index:2;padding:1px 5px;border:1px solid #9fe8ff;border-radius:999px;background:#083044;color:#e6fbff;font-size:10px;line-height:13px;font-weight:700;white-space:nowrap;box-shadow:0 0 6px #7fe7ff66}'
      ,'@keyframes ko-frost-shimmer{0%{opacity:.35}50%{opacity:1}100%{opacity:.35}}'
      ,'@keyframes ko-flake{0%{opacity:0;transform:rotate(calc(var(--f) * 60deg)) translateY(-5px) scale(.6)}40%{opacity:1}100%{opacity:0;transform:rotate(calc(var(--f) * 60deg)) translateY(-26px) scale(1.15)}}'
      ,'@media (prefers-reduced-motion: reduce){.ko-clock-frost,.ko-clock-shimmer,.ko-clock-flake{animation:none!important}}'
      ,'body.reduced-motion .ko-clock-frost,body.motion-off .ko-clock-frost,body.ko-effects-off .ko-clock-frost,body.reduced-motion .ko-clock-shimmer,body.motion-off .ko-clock-shimmer,body.ko-effects-off .ko-clock-shimmer,body.reduced-motion .ko-clock-flake,body.motion-off .ko-clock-flake,body.ko-effects-off .ko-clock-flake{animation:none!important}'
      ,'.ko-water-drain{position:absolute;left:0;right:0;bottom:0;height:100%;background:#03121f;opacity:.72;z-index:1;pointer-events:none;transition:height calc(.6s * var(--ko-dur,1)) linear}'
      ,'.ko-water-drain[hidden]{display:none}'
      ,'.ko-collection-sets .ko-set-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px}'
      ,'.ko-set-card{display:flex;flex-direction:column;gap:3px;padding:6px 7px;border:1px solid #164a6b;background:#062235;color:#d9f7ff}'
      ,'.ko-set-card[data-equipped="true"]{border-color:#ffe14d;box-shadow:0 0 0 1px #ffe14d55}'
      ,'.ko-set-card[data-active="true"]{border-color:#7fe7ff;background:#083044}'
      ,'.ko-set-name{color:#ffe89a;font-size:10px;line-height:13px}'
      ,'.ko-set-effect{color:#bfe6ff;font-size:9px;line-height:12px}'
      ,'.ko-set-state{color:#7fe7ff;font-size:9px;line-height:12px}'
      ,'body.reduced-motion .ko-water-drain,body.motion-off .ko-water-drain,body.ko-effects-off .ko-water-drain{transition:none!important}'
      ,'body.reduced-motion .ko-oceanic-wave i,body.motion-off .ko-oceanic-wave i,body.ko-effects-off .ko-oceanic-wave i{animation:none!important;transform:scaleY(.7)}'
      ,'@media (prefers-reduced-motion: reduce){.ko-water-drain{transition:none!important}}'
      ,'@media (prefers-reduced-motion: reduce){.ko-oceanic-wave i{animation:none!important;transform:scaleY(.7)}}'
      ,'@media (max-width: 900px){.ko-friends{right:clamp(170px,23vw,210px)}}'
      ,'@media (max-width: 620px){.ko-friends{right:68px;width:112px}.ko-collection{padding:6px 8px}.ko-collection-grid{grid-template-columns:repeat(auto-fill,minmax(82px,1fr))}}'
      ,'.ko-entry .ko-entry-head{gap:8px;margin-bottom:3px}'
      ,'.ko-entry .ko-entry-head .ko-avatar{height:46px;width:auto}'
      ,'.ko-entry>p{margin:1px 0}'
      ,'.ko-entry .ko-entry-streak{margin:2px 0}'
      ,'.ko-entry .ko-stats{gap:4px;margin:4px 0}'
      ,'.ko-entry .ko-stat{padding:2px 5px;min-width:70px}'
      ,'.ko-entry .ko-mode-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:4px 0;align-items:stretch}'
      ,'.ko-entry .ko-mode-pick-title{grid-column:1/-1;margin:0;font-size:9px;line-height:11px}'
      ,'.ko-entry .ko-mode-card{gap:2px;padding:4px 5px;min-width:0}'
      ,'.ko-entry .ko-mode-name{font-size:10px;line-height:12px;overflow-wrap:anywhere}'
      ,'.ko-entry .ko-mode-note{font-size:8.5px;line-height:10px;flex:1;overflow-wrap:anywhere}'
      ,'.ko-entry .ko-mode-card .ko-btn{min-height:24px;padding:2px 4px;font-size:9px;line-height:1;letter-spacing:.2px}'
      ,'.ko-entry .ko-entry-row{margin-top:4px}'
      ,'.ko-entry{text-align:center;background:#04121fee}'
      ,'.ko-entry-top{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px}'
      ,'.ko-entry-tokens{display:flex;align-items:center;gap:6px}'
      ,'.ko-token-chip{display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border:2px solid #1b4a63;border-radius:999px;background:#061a2b;font-size:11px;color:#fff;font-variant-numeric:tabular-nums}'
      ,'.ko-token-gems .ko-token-icon{color:#ff7ae3}'
      ,'.ko-token-bucks .ko-token-icon{color:#ffe89a}'
      ,'.ko-entry-titles{text-align:left}'
      ,'.ko-entry .ko-title{font-size:clamp(20px,3.4vh,28px);letter-spacing:2px;margin:0 0 2px;color:#fff}'
      ,'.ko-entry .ko-sub{font-size:clamp(11px,1.6vh,14px);letter-spacing:3px;text-transform:uppercase;color:#bfe6f7;margin:0}'
      ,'.ko-entry .ko-entry-head{justify-content:center}'
      ,'.ko-entry-best{margin:6px 0 4px;font-size:clamp(13px,2vh,16px);letter-spacing:1.5px;color:#ffe89a;font-weight:700;font-variant-numeric:tabular-nums}'
      ,'.ko-entry-tabs{display:flex;align-items:center;justify-content:center;gap:8px;margin:6px 0 2px}'
      ,'.ko-entry-tabs .ko-tab{background:transparent;border:none;box-shadow:none;color:#9fc4e0;font:inherit;font-size:clamp(12px,1.8vh,15px);letter-spacing:2px;padding:3px 6px;cursor:pointer;text-transform:uppercase}'
      ,'.ko-entry-tabs .ko-tab-on{color:#ff7ae3;text-decoration:underline;text-underline-offset:4px}'
      ,'.ko-entry-tabs .ko-tab-sep{color:#2f6ea8}'
      ,'.ko-entry .ko-shop-btn{border-radius:999px;padding:4px 12px;font-size:11px;letter-spacing:1px}'
      ,'.ko-entry .ko-begin{width:100%;min-height:50px;font-size:clamp(15px,2.4vh,19px);letter-spacing:2px;margin-top:4px}'
      ,'.ko-entry .ko-entry-row{flex-direction:column;align-items:stretch}'
      ,'.ko-entry .ko-entry-row .ko-btn:not(.ko-primary){min-height:30px;font-size:10px}'
      ,'.ko-daily-box{border:1px solid #2f6ea8;background:#041a2b;padding:6px 8px;margin:5px 0;display:flex;flex-direction:column;gap:4px}'
      ,'.ko-daily-head{display:flex;align-items:center;justify-content:space-between;gap:8px}'
      ,'.ko-daily-title{color:#7fe7ff;font-size:11px;letter-spacing:1px;text-transform:uppercase}'
      ,'.ko-daily-count{color:#ff7ae3;font-size:10px}'
      ,'.ko-daily-bar{height:7px;border:1px solid #2f6ea8;background:#02101a;overflow:hidden}'
      ,'.ko-daily-fill{display:block;height:100%;background:linear-gradient(90deg,#2f6ea8,#ff7ae3);transition:width .25s ease}'
      ,'.ko-daily-next{color:#9fc4e0;font-size:10px}'
      ,'.ko-daily-claim{min-height:28px!important;font-size:10px!important;background:#ff7ae3!important;color:#03121f!important}'
      ,'.ko-daily-msg{margin:0;color:#ffe14d;font-size:10px}'
      ,'.ko-zone-line{display:flex;flex-wrap:wrap;gap:4px;margin:4px 0}'
      ,'.ko-zone-chip,.ko-hazard-chip,.ko-pattern-chip,.ko-scene-chip{font-size:9px;padding:2px 5px;border:1px solid #2f6ea8;background:#041a2b;color:#9fc4e0}'
      ,'.ko-hazard-chip{border-color:#ff7a6b;color:#ffb3a8}'
      ,'.ko-pattern-chip{border-color:#ff7ae3;color:#ffb7f0}'
      ,'.ko-scene-chip{border-color:#7fe7ff;color:#bff3ff}'
      ,'.ko-skill-summary{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:0 0 6px;font-size:11px;color:#9fc4e0}'
      ,'.ko-skill-avail{color:#7fe7ff;font-weight:700}'
      ,'.ko-skill-spent{color:#ffb7f0}'
      ,'.ko-skill-respec{margin-left:auto;min-height:28px!important;font-size:10px!important}'
      ,'.ko-skill-msg{margin:0 0 5px;color:#ffe14d;font-size:10px}'
      ,'.ko-skills-body{gap:3px!important}'
      ,'.ko-skill-tier-head{font-size:10px;letter-spacing:1px;color:#7fe7ff;border-bottom:1px solid #173c5c;padding:3px 0 1px;text-transform:uppercase}'
      ,'.ko-skill-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px;margin-bottom:4px}'
      ,'.ko-skill-node{display:flex;flex-direction:column;gap:2px;text-align:left;min-height:74px;padding:4px 5px;border:1px solid #2f6ea8;background:#041a2b;color:#d9f7ff;font:inherit;cursor:pointer}'
      ,'.ko-skill-node.ko-skill-locked{opacity:.55;border-style:dashed}'
      ,'.ko-skill-node.ko-skill-available{border-color:#7fe7ff;box-shadow:0 0 0 1px #7fe7ff33}'
      ,'.ko-skill-node.ko-skill-owned{border-color:#5fd18b;background:#06251c}'
      ,'.ko-skill-node.ko-skill-max{border-color:#ff7ae3;background:#2a0f2b}'
      ,'.ko-skill-name{font-size:9px;line-height:1.15;color:#e8fbff}'
      ,'.ko-skill-desc{font-size:8px;line-height:1.15;color:#9fc4e0}'
      ,'.ko-skill-meta{font-size:8px;color:#ffe14d}'
      ,'.ko-skill-state{font-size:8px;letter-spacing:.5px;text-transform:uppercase;color:#7fe7ff}'
      ,'.ko-skill-owned .ko-skill-state{color:#5fd18b}'
      ,'.ko-skill-max .ko-skill-state{color:#ff7ae3}'
      ,'.ko-skills-fs{z-index:80!important}'
      ,'.ko-skills .stv-head-slim{display:none}'
      ,'.ko-skills .ko-skills-body{gap:0!important;overflow-y:auto}'
      ,'.ko-skills .stv-viewport{max-height:56vh}'
      ,'.ko-skills .stv-fullscreen .stv-viewport{max-height:none}'
      ,'.ko-codex-body,.ko-scenes-body{gap:5px!important}'
      ,'.ko-codex-featured{color:#ff7ae3;font-size:12px;margin:0}'
      ,'.ko-codex-h{color:#7fe7ff;font-size:11px;letter-spacing:1px;margin:8px 0 2px;text-transform:uppercase}'
      ,'.ko-codex-row{display:flex;flex-direction:column;gap:2px;border:1px solid #2f6ea8;background:#041a2b;padding:5px 7px}'
      ,'.ko-codex-row.ko-codex-on{border-color:#ff7ae3;background:#1b0b20}'
      ,'.ko-codex-row.ko-codex-locked{opacity:.6;border-style:dashed}'
      ,'.ko-codex-name{color:#e8fbff;font-size:11px}'
      ,'.ko-codex-tell{color:#7fe7ff;font-size:10px}'
      ,'.ko-codex-desc{color:#9fc4e0;font-size:10px}'
      ,'.ko-codex-range{color:#ff7ae3;font-size:10px}'
      ,'.ko-codex-hazard{color:#ffb3a8;font-size:10px}'
      ,'.ko-codex-prompt{color:#bff3ff;font-size:10px}'
      ,'.ko-codex-lockline{color:#ffe14d;font-size:9px}'
      ,'.ko-scene-use{align-self:flex-start;min-height:26px!important;font-size:10px!important}'
      ,'.ko-scene-use:disabled{opacity:.45;cursor:not-allowed}'
      ,'.ko-verdict-combo,.ko-verdict-perfect-badge,.ko-verdict-pattern,.ko-verdict-zonebonus{font-size:11px;letter-spacing:1px;color:#ffe14d;margin:2px 0;font-weight:700}'
      ,'.ko-verdict-combo{color:#ff7ae3}'
      ,'.ko-verdict-pattern{color:#ffb7f0}'
      ,'.ko-verdict-zonebonus{color:#bff3ff}'
      ,'.ko-combo-note,.ko-daily-end{color:#ff7ae3;font-size:10px;margin:2px 0}'
      ,'.ko-combo-break{animation:ko-combo-break .6s ease}'
      ,'@keyframes ko-combo-break{0%,100%{transform:translate(0,0);filter:none}15%{transform:translate(-7px,3px) rotate(-1.5deg);filter:hue-rotate(-40deg) saturate(1.6)}35%{transform:translate(6px,-4px) rotate(1.5deg)}55%{transform:translate(-4px,2px)}75%{transform:translate(3px,-2px)}}'
      ,'.ko-entry-today,.ko-comeback-note{color:#bff3ff;font-size:10px;margin:2px 0}'
      ,'.ko-comeback-note[data-active="true"]{color:#ffe14d}'
      ,'.ko-milestone-entry{display:flex;flex-direction:column;gap:2px;margin:3px 0}'
      ,'.ko-milestone-text{color:#7fe7ff;font-size:10px}'
      ,'.ko-milestone-bar,.ko-mission-bar{height:5px;background:#041a2b;border:1px solid #2f6ea8;overflow:hidden}'
      ,'.ko-milestone-fill{display:block;height:100%;background:linear-gradient(90deg,#7fe7ff,#ffe14d)}'
      ,'.ko-missions{display:flex;flex-direction:column;gap:3px;margin:4px 0;padding:4px;border:1px solid #2f6ea8;background:#041a2b}'
      ,'.ko-missions-title{color:#ffe14d;font-size:10px;letter-spacing:1px;text-transform:uppercase}'
      ,'.ko-mission-row{display:flex;flex-direction:column;gap:1px;border-top:1px solid #173c5c;padding-top:2px}'
      ,'.ko-mission-head{display:flex;justify-content:space-between;gap:4px}'
      ,'.ko-mission-name{color:#e8fbff;font-size:10px;font-weight:700}'
      ,'.ko-mission-progress{color:#7fe7ff;font-size:10px}'
      ,'.ko-mission-desc{color:#9fc4e0;font-size:9px}'
      ,'.ko-mission-fill{display:block;height:100%;background:#5fd18b}'
      ,'.ko-mission-row[data-done="true"] .ko-mission-fill{background:#ffe14d}'
      ,'.ko-mission-claim{align-self:flex-start;min-height:24px!important;font-size:9px!important;padding:2px 6px!important}'
      ,'.ko-mission-state{color:#5fd18b;font-size:9px}'
      ,'.ko-mission-msg{color:#ffe14d;font-size:9px;margin:0}'
      ,'.ko-depth-tick{animation:ko-depth-tick .35s ease}'
      ,'@keyframes ko-depth-tick{0%{transform:scale(1)}45%{transform:scale(1.22);color:#ffe14d}100%{transform:scale(1)}}'
      ,'.ko-streak-pop{animation:ko-streak-pop .42s ease}'
      ,'.ko-boss-pulse{animation:ko-boss-pulse .55s ease}'
      ,'@keyframes ko-boss-pulse{0%,100%{box-shadow:inset 0 0 0 0 rgba(255,122,227,0)}50%{box-shadow:inset 0 0 0 5px rgba(255,122,227,.45)}}'
      ,'.ko-combo-pop{animation:ko-combo-pop .5s ease}'
      ,'@keyframes ko-combo-pop{0%{transform:scale(.6);opacity:.4}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}'
      ,'.ko-perfect-pop{animation:ko-perfect-pop .5s ease}'
      ,'@keyframes ko-perfect-pop{0%{transform:scale(.7) rotate(-4deg)}55%{transform:scale(1.2) rotate(2deg)}100%{transform:scale(1) rotate(0)}}'
      ,'.ko-record-pop{animation:ko-record-pop .6s ease}'
      ,'@keyframes ko-record-pop{0%{transform:scale(.7);color:#fff}55%{transform:scale(1.22);color:#ffe14d}100%{transform:scale(1)}}'
      ,'.ko-verdict-quick,.ko-verdict-milestone,.ko-verdict-loot,.ko-verdict-record{font-size:11px;letter-spacing:.6px;color:#7fe7ff;margin:2px 0;font-weight:700}'
      ,'.ko-verdict-milestone{color:#ffe14d}'
      ,'.ko-verdict-loot{color:#bff3ff}'
      ,'.ko-verdict-loot.ko-jackpot{color:#ffe14d;text-shadow:0 0 8px #ffe14d}'
      ,'.ko-verdict-record{color:#ff7ae3}'
      ,'.ko-verdict-quick{color:#5fd18b}'
      ,'.ko-end-milestones,.ko-end-loot{color:#ffe14d;font-size:10px;margin:2px 0}'
      ,'.ko-shield-chip{border-color:#7fe7ff;color:#bff3ff;background:#06283a}'
      ,'.ko-shield-chip[hidden]{display:none}'
      ,'.ko-so-close-card{border-color:#ffe14d!important;background:#1a1406f2!important}'
      ,'.ko-so-close-pop{animation:ko-so-close-pop .5s cubic-bezier(.2,1.4,.4,1)}'
      ,'@keyframes ko-so-close-pop{0%{transform:scale(.65);opacity:.2}60%{transform:scale(1.18)}100%{transform:scale(1)}}'
      ,'.ko-so-close{display:flex;flex-direction:column;gap:2px;margin:4px 0;padding:6px 8px;border:1px solid #ffe14d55;background:#2a1f05;color:#ffe89a;font-size:11px;line-height:1.35}'
      ,'.ko-so-close-record{color:#fff;font-weight:700;margin:0}'
      ,'.ko-so-close-letters{color:#bff3ff;font-size:10px;margin:0}'
      ,'.ko-so-close-pattern{font-size:18px;letter-spacing:3px;color:#ffe14d;font-weight:700;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;margin:2px 0}'
      ,'.ko-so-close-near{color:#ffb7f0;font-size:10px;margin:0}'
      ,'.ko-so-close-again{background:#ffe14d!important;color:#03121f!important;font-weight:700}'
      ,'.ko-so-close-hint{color:#9fc4e0;font-size:9px;margin:2px 0}'
      ,'@media (prefers-reduced-motion: reduce){.ko-so-close-pop{animation:none!important}}'
      ,'.ko-overlay{--ko-aura:#5ad1c8}'
      ,'.ko-overlay .ko-scene-sprite{filter:drop-shadow(0 0 6px var(--ko-aura,#5ad1c8)) drop-shadow(0 0 16px var(--ko-aura,#5ad1c8))}'
      ,'.ko-overlay .ko-entry-head .ko-avatar,.ko-overlay .ko-drawer .ko-avatar{filter:drop-shadow(0 0 4px var(--ko-aura,#5ad1c8)) drop-shadow(0 0 12px var(--ko-aura,#5ad1c8))}'
      ,'.ko-panel-shield{margin-left:auto;margin-right:4px}'
      ,'.ko-mascot-dock{position:absolute;left:max(50px,calc(env(safe-area-inset-left) + 50px));bottom:max(6px,env(safe-area-inset-bottom));z-index:9;width:104px;height:48px;display:flex;align-items:flex-end;justify-content:center;pointer-events:none;overflow:visible}'
      ,'.ko-mascot-dock[hidden]{display:none!important}'
      ,'.ko-mascot-aura{position:absolute;left:50%;top:50%;width:96px;height:44px;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(ellipse at center,var(--ko-aura,#7fe7ff) 0%,transparent 72%);opacity:.85;filter:blur(2px);box-shadow:0 0 18px 6px var(--ko-aura,#7fe7ff);z-index:0}'
      ,'.ko-mascot-dock.ko-mascot-rainbow .ko-mascot-aura{background:conic-gradient(from 0deg,#ff4d4d,#ff9f1c,#ffe14d,#4dff88,#4dd2ff,#7a5cff,#ff4fd8,#ff4d4d);box-shadow:0 0 18px 6px #ff4fd8}'
      ,'.ko-mascot-sprite-box{position:relative;z-index:1;display:flex;align-items:flex-end;justify-content:center;height:42px;max-width:92px}'
      ,'.ko-mascot-sprite{display:block;height:42px;width:auto;max-width:88px;image-rendering:pixelated;filter:drop-shadow(0 0 4px var(--ko-aura,#7fe7ff))}'
      ,'@keyframes ko-mascot-glow{0%,100%{opacity:.72;transform:translate(-50%,-50%) scale(.95)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.06)}}'
      ,'@keyframes ko-mascot-hue{from{filter:blur(2px) hue-rotate(0deg)}to{filter:blur(2px) hue-rotate(360deg)}}'
      ,'@media (prefers-reduced-motion: no-preference){body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-mascot-dock:not(.ko-mascot-reduced) .ko-mascot-aura{animation:ko-mascot-glow calc(2.6s * var(--ko-dur,1)) ease-in-out infinite}body:not(.reduced-motion):not(.motion-off):not(.ko-effects-off) .ko-mascot-dock.ko-mascot-rainbow:not(.ko-mascot-reduced) .ko-mascot-aura{animation:ko-mascot-hue calc(4s * var(--ko-dur,1)) linear infinite}}'
      ,'@media (prefers-reduced-motion: reduce){.ko-mascot-aura,.ko-mascot-sprite{animation:none!important}.ko-mascot-aura{opacity:.85}}'
      ,'body.reduced-motion .ko-mascot-aura,body.motion-off .ko-mascot-aura,body.ko-effects-off .ko-mascot-aura{animation:none!important;opacity:.85}'
      ,'.ko-center{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 46px)}'
      ,'.ko-card{max-height:calc(100dvh - var(--ko-ruler-top,120px) - max(12px,env(safe-area-inset-bottom)) - 46px)}'
      ,'.ko-collection{bottom:54px}'
      ,'.ko-drawer{bottom:calc(max(10px,env(safe-area-inset-bottom)) + 48px)}'
      ,'@media (max-width: 620px){.ko-mascot-dock{left:48px;width:88px}.ko-mascot-sprite-box{max-width:82px}.ko-mascot-sprite{height:38px}.ko-mascot-aura{width:82px;height:40px}}'
      ,'@media (max-width: 620px){.ko-skill-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.ko-skill-node{min-height:60px}}'
      ,'.ko-golden-banner{display:flex;flex-direction:column;align-items:center;gap:1px;margin:3px 0 0;padding:3px 8px;border:1px solid #ffe14d;background:linear-gradient(90deg,#3a2b05,#6b4e07,#3a2b05);color:#ffe14d;text-align:center}'
      ,'.ko-golden-banner[hidden]{display:none}'
      ,'.ko-golden-title{font-size:11px;letter-spacing:2px;font-weight:800;text-shadow:0 0 8px #ffe14d}'
      ,'.ko-golden-note{font-size:9px;color:#fff6b8}'
      ,'.ko-overlay[data-golden="true"] .ko-scene-sprite{filter:drop-shadow(0 0 8px #ffe14d) drop-shadow(0 0 20px #ffb000)}'
      ,'.ko-overlay[data-golden="true"] .ko-topbar{border-color:#ffe14d}'
      ,'.ko-overlay[data-golden="true"] .ko-scene-krill{animation:ko-golden-glow calc(1.6s * var(--ko-dur,1)) ease-in-out infinite}'
      ,'@keyframes ko-golden-glow{0%,100%{filter:drop-shadow(0 0 3px #ffe14d)}50%{filter:drop-shadow(0 0 12px #ffe14d)}}'
      ,'.ko-mascot-dock.ko-mascot-golden .ko-mascot-aura{background:radial-gradient(circle,#ffe14d 0%,#ffb000 45%,transparent 72%)}'
      ,'.ko-scene-krill.ko-krillion-pet{animation:ko-krillion-pet .6s ease}'
      ,'@keyframes ko-krillion-pet{0%{transform:scale(1)}25%{transform:scale(1.12) rotate(-3deg)}55%{transform:scale(.96) rotate(3deg)}100%{transform:scale(1)}}'
      ,'.ko-skin-state.ko-bugdex-lock{color:#b6ffb8;border-color:#3f7a1f}'
      ,'@media (prefers-reduced-motion: reduce){.ko-overlay[data-golden="true"] .ko-scene-krill,.ko-scene-krill.ko-krillion-pet{animation:none!important}}'
      ,'@media (max-width: 520px){.ko-input-row{flex-wrap:wrap;justify-content:stretch}.ko-input-row .ko-input{order:-1;flex:1 1 100%;width:100%;min-width:0;box-sizing:border-box}.ko-input-row .ko-clock{order:0}.ko-input-row .ko-btn{flex:1 1 0;min-width:0}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  const made = typeof module === 'object' && module.exports ? null : build();
  if (typeof module === 'object' && module.exports) module.exports = { build: build };
  else root.BOKrillionOceanUI = made;
})(typeof globalThis === 'undefined' ? this : globalThis);
