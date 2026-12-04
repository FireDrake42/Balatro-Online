'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
// Only the app bootstrap registration is stubbed. The models load normally.
require('./yanma-anorith');
// No paired host is created in these model tests; browser QA uses the real host.
globalThis.BOYanmaAnorithNative = {claimEngine: () => ({}), claimHost: () => ({})};
const PG = require('./progression');
const IS = require('./interest-settings');
const EI = require('./exp-interest');
const Proof = require('./compound-interest-proof');
const Graphs = require('./interest-graphs-r168');
const rules = Proof.RULES;
const player = (level, xp, cap = 100) => Object.assign(PG.create(), {level, xp, cap, totalXp: 1000000});
const pending = (level, xp, cap) => {
  const p = player(level, xp, cap);
  p.levelInterest = {level, mode: 'pending'};
  return p;
};
const reverse = (level, xp, cap) => {
  const p = pending(level, xp, cap);
  PG.selectLevelInterest(p, level, 'reverse');
  return p;
};
const fraction = (p, config = rules) => IS.effective(p.level, config, p).rateFraction;
const gain = (p, xp, id, config = rules) => PG.addAwardedXp(p, xp, id, config);
let pass = 0, fail = 0;
function test(name, fn) {
  try {fn(); ++pass; console.log('PASS ' + name);}
  catch (error) {++fail; console.error('FAIL ' + name + '\n' + error.stack);}
}

test('legacy profiles retain existing CI rate, interval and serialized readback', () => {
  for (const [level, rate, ms] of [[20, .0001, 1000], [26, .00015, 1000], [30, .00025, 1000], [44, .00025, 800]]) {
    const p = player(level, 200);
    const raw = JSON.stringify(p);
    assert.equal(fraction(p), rate);
    assert.equal(EI.rate(p, rules), 200 * rate);
    assert.equal(EI.intervalMs(level, rules, p), ms);
    assert.equal(JSON.stringify(PG.normalize(p, rules)), raw);
    assert.equal(JSON.stringify(p), raw);
  }
});
test('explicit Compound stays identical, even with timing preferences', () => {
  const p = pending(44, 200);
  const config = {...rules, interestChoice: IS.select(1)};
  PG.selectLevelInterest(p, 44, 'compound');
  assert.deepEqual(IS.effective(44, config, p), IS.effective(44, config));
  gain(p, 1);
  assert.equal(PG.readLevelInterest(p).mode, 'compound');
});
test('unknown and stale mode fields are inert and preserved', () => {
  for (const state of [null, {level: 20, mode: 'future', units: 8000}, {level: 20, mode: 'reverse', units: 5001}, {level: 21, mode: 'reverse', units: 5000}]) {
    const p = {...player(20, 200), levelInterest: state};
    const raw = JSON.stringify(p);
    assert.equal(fraction(p), .0001);
    assert.equal(JSON.stringify(PG.normalize(p, rules)), raw);
    assert.equal(JSON.stringify(p), raw);
  }
});
test('bar progress below 1000 is 5× base, independent of bank', () => {
  for (const xp of [0, 999, 999.9999999999999]) assert.equal(fraction(reverse(20, xp)), .0005);
  const p = reverse(20, 12000, 20);
  const config = {...rules, costOverrides: {...rules.costOverrides, 20: 900}};
  gain(p, 1, 'at-low-cap', config);
  assert.equal(fraction(p, config), .0005);
  assert.equal(EI.rate(p, config), p.xp * .0005);
});
test('threshold and actual gains produce exactly 0.05, 0.04999, 0.04998%', () => {
  const p = reverse(20, 999);
  gain(p, 1, 'cross');
  assert.equal(fraction(p), .0005);
  gain(p, 1, 'decay-1');
  assert.equal(fraction(p), .0004999);
  assert.equal(PG.readLevelInterest(p).units, 4999);
  gain(p, 0, 'zero'); gain(p, 1, 'decay-1');
  assert.equal(PG.readLevelInterest(p).units, 4999);
  gain(p, 1, 'decay-2');
  assert.equal(fraction(p), .0004998);
});
test('bank excess increases shaves at 1000/2000/3000 and caps by 501000', () => {
  for (const [xp, shave] of [[0, 1], [999.9999999999999, 1], [1000, 1], [1999.9999999999998, 1], [2000, 2], [3000, 3], [499999, 499], [500000, 500], [501000, 500], [Number.MAX_SAFE_INTEGER, 500]]) assert.equal(PG.reverseShaveUnits(xp), shave);
  const p = reverse(20, 1999, 20);
  gain(p, 1);
  assert.equal(PG.readLevelInterest(p).units, 4998);
});
test('rate never falls below exactly 0.005%', () => {
  const p = reverse(20, 501000, 20);
  for (let i = 0; i < 12; ++i) gain(p, 1);
  assert.equal(PG.readLevelInterest(p).units, 500);
  assert.equal(fraction(p), .00005);
});
test('only actual levels 20–99 offer a choice; choice stays locked until next level', () => {
  for (const [from, to, offered] of [[18, 19, false], [19, 20, true], [98, 99, true], [99, 100, false]]) {
    const p = player(from, PG.cost(from, rules) - 1);
    assert.equal(gain(p, 1).toLevel, to);
    assert.equal(PG.readLevelInterest(p)?.mode === 'pending', offered);
  }
  assert.equal(PG.isInterestChoiceLevel(101), false);
  const p = reverse(20, PG.cost(20, rules) - 10);
  gain(p, 1);
  assert.equal(PG.readLevelInterest(p).units, 4996);
  assert.throws(() => PG.selectLevelInterest(p, 20, 'compound'), /interest choice/i);
  gain(p, 9);
  assert.equal(p.level, 21);
  assert.equal(PG.readLevelInterest(p).mode, 'pending');
  assert.equal(fraction(p), .0001);
  PG.selectLevelInterest(p, 21, 'reverse');
  assert.equal(fraction(p), .0005);
  assert.equal(PG.readLevelInterest(p).units, 5000);
  assert.equal(EI.rate(player(19, 200), rules), 0);
  assert.equal(EI.rate(player(100, 200), rules), 0);
});
test('multi-level jumps offer only the final level; reads never create offers', () => {
  const p = player(19, 0);
  assert.equal(gain(p, PG.cost(19, rules) + PG.cost(20, rules)).toLevel, 21);
  assert.deepEqual(PG.readLevelInterest(p), {level: 21, mode: 'pending'});
  const old = player(19, PG.cost(19, rules));
  const raw = JSON.stringify(old);
  assert.equal(PG.normalize(old, rules).level, 20);
  assert.equal(PG.readLevelInterest(PG.normalize(old, rules)), null);
  assert.equal(JSON.stringify(old), raw);
});
test('settling a stale arriving offer never activates it', () => {
  const p = player(20, PG.cost(20, rules));
  p.levelInterest = {level: 21, mode: 'reverse', units: 800};
  const raw = JSON.stringify(p);
  const view = PG.normalize(p, rules);
  assert.equal(view.level, 21);
  assert.equal(PG.readLevelInterest(view), null);
  assert.equal(JSON.stringify(p), raw);
  gain(p, 1);
  assert.deepEqual(PG.readLevelInterest(p), {level: 21, mode: 'pending'});
});
test('native run receipt and reload retain decay; duplicates do not shave', () => {
  const p = reverse(20, 1000, 20);
  const events = [{kind: 'hand-play', seq: 1, cards: 1, baseXp: 1}];
  PG.applyEvents(p, 'test-run', events, rules);
  const reloaded = PG.normalize(JSON.parse(JSON.stringify(p)), rules);
  assert.equal(fraction(reloaded), .0004999);
  assert.equal(PG.applyEvents(reloaded, 'test-run', events, rules).duplicates, 1);
  assert.equal(fraction(reloaded), .0004999);
});
test('real guarded EI step pays the whole bank, shaves and replays its exact receipt', () => {
  const p = reverse(20, 1000);
  const r = EI.step(p, EI.create(), 1000, rules);
  assert.equal(r.awardedXp, .5);
  assert.equal(r.progression.xp, 1000.5);
  assert.equal(fraction(r.progression), .0004999);
  assert.equal(r.state.compoundEpoch.last.interval, 1000);
  assert.deepEqual(EI.normalize(r.state), r.state);
  assert.equal(EI.validateProfile(r.profile), true);
  const tampered = JSON.parse(JSON.stringify(r.state));
  tampered.compoundEpoch.last.after.levelInterest.units++;
  assert.throws(() => EI.normalize(tampered), /native replay/);
});
test('CI proof can carry a new eligible level-up, but historical proof never acquires an offer', () => {
  const raw = fs.readFileSync(require.resolve('./test-rci-legacy-proof.json'), 'utf8').trimEnd();
  const fixture = JSON.parse(raw);
  assert.equal(fixture.progression.level, 21);
  assert.equal(EI.validateProfile(fixture), true);
  assert.equal(JSON.stringify(EI.readImmutableStoredProfileV5(raw).value), raw);
  const r = EI.step(fixture.expInterest.compoundEpoch.last.before, EI.create(), 1000, rules);
  assert.equal(r.awardedXp, fixture.expInterest.totalXp);
  assert.equal(PG.readLevelInterest(r.progression).mode, 'pending');
  assert.equal(EI.validateProfile(r.profile), true);
});
test('RCI has a one-second interval and still validates legacy settings', () => {
  const p = reverse(44, 1000);
  const cfg = {...rules, interestChoice: IS.select(10)};
  assert.equal(EI.intervalMs(44, cfg), 100);
  assert.equal(EI.intervalMs(44, cfg, p), 1000);
  assert.throws(() => EI.rate(p, {...cfg, interestChoice: {index: 99}}), /Saved interest choice/);
  assert.equal(EI.step(p, EI.create(), 999, cfg).unchanged, true);
  const r = EI.payEligible(p, EI.create(), 2100, 1000, cfg);
  assert.equal(r.payments, 2);
  assert.equal(r.remainderMs, 100);
  assert.equal(PG.readLevelInterest(r.progression).units, 4998);
});
test('legacy and marked v2 daily-source journals recover the exact original payout', () => {
  const CS = require('./cloud-save-r172'), SS = require('./save-slots-r172');
  const NH = require('./native-profile-host-r172'), NFT = require('./native-feature-transaction');
  const [pk, rk, sk, ds, dt] = CS.KEYS;
  const meta = {version:1, revision:0, active:1, slots:[1,2,3].map(id => ({id, generation:`rci-fixture-${id}`,
    profileSeen:id===1, archive:id===1 ? null : Object.fromEntries(SS.KEYS.map(k => [k,null]))}))};
  const context = JSON.stringify({meta:JSON.stringify(meta), reset:null});
  const p = Object.fromEntries(['runs','wins','losses','hands','discards','cardsPlayed','cardsDiscarded','blinds','money','best','ante'].map(k => [k,0]));
  Object.assign(p, {achievements:[], handCounts:{}, deckWins:{}, deckStakeWins:{}, jokerStakeWins:{}, challengeWins:{},
    progression:player(19, PG.cost(19, NH.PLAYER_XP_CONFIG) - 100, 20)});
  const before = {[pk]:JSON.stringify(p), [rk]:null, [sk]:null,
    [ds]:JSON.stringify({version:1,revision:1,streak:1,medalsHalf:498,lastClaimDay:'2026-10-25'}), [dt]:null};
  for (const marked of [false,true]) {
    const source = {key:ds, kind:'check-in', at:Date.UTC(2026,9,26,12), ...(marked?{levelInterestPolicy:1}:{})};
    const input = {before, context, sourceKeys:[ds], sources:[source]};
    const payment = CS.prepareNativeAux(input);
    assert.equal(payment.summaries[0].awardedXp, 200);
    assert.equal(payment.profile.progression.level, 20);
    assert.equal(PG.readLevelInterest(payment.profile.progression)?.mode, marked?'pending':undefined);
    const transition = {...input, after:payment.after};
    assert.equal(CS.validateAuxTransition(transition), true);
    assert.throws(() => CS.validateAuxTransition({...transition, sources:[{...source,levelInterestPolicy:2}]}), /interest policy/);
    const other = {key:ds, kind:'check-in', at:source.at, ...(!marked?{levelInterestPolicy:1}:{})};
    assert.throws(() => CS.validateAuxTransition({...transition, sources:[other]}), /whole image/);
    for (const state of ['prepared','committed']) {
      const entries = new Map(Object.entries({...before, [pk]:payment.after[pk]}));
      entries.set(NFT.JOURNAL_KEY, JSON.stringify({version:2,id:'rci-journal',state,...transition}));
      const storage = {getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
      const tx = NFT.create({storage,assertOwner(){},assertContext:c=>assert.equal(c,context),token:()=>'rci-journal',
        validateBank:CS.validateBank,validateAuxTransition:CS.validateAuxTransition});
      assert.equal(tx.recover().direction, state==='committed'?'forward':'rollback');
      const target = state==='committed' ? payment.after : before;
      for (const key of CS.KEYS) assert.equal(storage.getItem(key),target[key]);
      assert.equal(storage.getItem(NFT.JOURNAL_KEY),null);
    }
  }
});
test('choice graphs label bank, bar progress and the RCI floor', () => {
  const [ci, rci] = Graphs.levelChoiceGraphs(IS.effective(20));
  assert.match(ci, /Banked XP/);
  assert.match(rci, /Progress XP/);
  assert.match(rci, /0\.005% floor/);
  assert.match(rci, /0\.05%/);
});
console.log(`RCI: ${pass} passed, ${fail} failed`);
process.exitCode = fail ? 1 : 0;
