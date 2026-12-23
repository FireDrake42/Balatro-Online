/* Pure synchronous injected policy-boundary orchestrator. NO canonical writer,
 * storage, model dependencies, timers, clocks, DOM, snapshots or rollback.
 *
 * BOPowerBoundary.create(host) -> frozen {run(action), status()}.
 * All callbacks are synchronous and mutators return own-data {ok:true,...}, or
 * {ok:false,definite:true,...} ONLY for proven prewrite validation refusal.
 * xpPaused() alone returns a strict boolean from ACTUAL policy, ignoring hold.
 *
 * Required host: preflight(), hold(boolean), interestPause(boolean), syncMoney(),
 * admitXpCheckpoint(), syncXp(boolean), xpPaused(), refreshMarket(), pause(Error).
 * hold ONLY assigns an idempotent parent transient flag, with no model/write.
 * Parent retains every existing owner/raw/revision/readback/global guard and
 * normalizes absent-session/ineligible controller no-ops to confirmed success.
 * Parent proves definite action refusal against POST-checkpoint owned data,
 * not stale pre-checkpoint snapshots. Never infer attempt certainty here.
 *
 * Any uncertainty is permanent; no reset/resume/unpause API. After a release or
 * unconfirmed hold, ONE best-effort control-only hold(true) reassertion precedes
 * global pause. This is not a model/write retry. Host pause failure cannot clear
 * the local latch. Reload/recovery remains the parent's guarded responsibility.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.BOPowerBoundary = factory();
}(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const REQUIRED = ['preflight','hold','interestPause','syncMoney','admitXpCheckpoint','syncXp','xpPaused','refreshMarket','pause'];
  // Descriptor-only protocol checks never call then(), await, or invoke result
  // getters. Extra result data is opaque: never enumerate/clone/freeze it.
  function resultKind(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return 'unknown';
    // Ordinary records only (including null-prototype/cross-realm records).
    // Reject Promise/exotic prototypes even with own ok:true/then:null.
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== null && Object.getPrototypeOf(prototype) !== null) return 'unknown';
    let cursor = value, depth = 0;
    while (cursor !== null) {
      if (++depth > 64) return 'unknown';
      const then = Object.getOwnPropertyDescriptor(cursor, 'then');
      if (then) {
        if (!Object.prototype.hasOwnProperty.call(then, 'value') || typeof then.value === 'function') return 'unknown';
        break;
      }
      cursor = Object.getPrototypeOf(cursor);
    }
    const ok = Object.getOwnPropertyDescriptor(value, 'ok');
    if (!ok || !Object.prototype.hasOwnProperty.call(ok, 'value')) return 'unknown';
    if (ok.value === true) return 'ok';
    if (ok.value !== false) return 'unknown';
    const definite = Object.getOwnPropertyDescriptor(value, 'definite');
    return definite && Object.prototype.hasOwnProperty.call(definite, 'value') && definite.value === true ? 'definite' : 'unknown';
  }
  function create(host) {
    if (!host || !['object','function'].includes(typeof host)) throw new TypeError('A synchronous power-boundary host is required.');
    const fn = Object.create(null);
    for (const name of REQUIRED) {
      const callback = host[name];
      if (typeof callback !== 'function') throw new TypeError('Missing synchronous power-boundary host.' + name);
      fn[name] = callback;
    }
    let busy = false, held = false, holdConfirmed = true, uncertain = false;
    let stage = 'idle', code = 'idle', reason = '', pauseAttempted = false, globalPauseConfirmed = false;
    function status() { return Object.freeze({busy,held,holdConfirmed,uncertain,stage,code,reason,pauseAttempted,globalPauseConfirmed}); }
    function fault(at, value, definite, cause) { return {stage:at,value,definite,cause}; }
    function failureReason(failure) {
      if (!failure) return undefined;
      const cause = failure.cause;
      if (cause !== undefined && cause !== null) {
        if (typeof cause === 'string' && cause) return cause;
        if (typeof cause.message === 'string' && cause.message) return cause.message;
      }
      return failure.value;
    }
    function step(name, args = []) {
      stage = name;
      if (name === 'hold') { held = args[0]; holdConfirmed = false; }
      let value, kind;
      try { value = fn[name].apply(host, args); kind = resultKind(value); }
      catch (cause) { throw fault(name, value, false, cause); }
      if (kind !== 'ok') throw fault(name, value, name !== 'hold' && kind === 'definite');
      if (name === 'hold') holdConfirmed = true;
      return value;
    }
    function actualXpPaused() {
      stage = 'xpPaused';
      let value;
      try { value = fn.xpPaused.call(host); }
      catch (cause) { throw fault('xpPaused', value, false, cause); }
      if (typeof value !== 'boolean') throw fault('xpPaused', value, false);
      return value;
    }
    function finish(xpAdmitted) {
      // XP must close its skipped interval under hold, using verified ACTUAL
      // policy. Releasing the transient flag is NOT a command to bypass policy.
      if (xpAdmitted) step('syncXp', [actualXpPaused()]);
      step('hold', [false]);
      step('syncMoney');
      step('interestPause', [false]);
      step('refreshMarket');
    }
    function blocked() { return {ok:false,code:'uncertain',uncertain:true,held:true,holdConfirmed,stage,reason}; }
    function latch(failure, actionResult, actionConfirmed) {
      uncertain = true; code = 'uncertain'; stage = failure.stage;
      reason = 'Power change is unconfirmed at ' + stage + '. Keep saved data; reload safely. Do not retry or roll back.';
      const reassert = !held || !holdConfirmed;
      held = true;
      if (reassert) {
        holdConfirmed = false;
        try { holdConfirmed = resultKind(fn.hold.call(host, true)) === 'ok'; } catch (_) {}
      }
      const error = new Error(reason);
      error.code = 'power-uncertain'; error.stage = stage;
      error.cause = failure.cause === undefined ? failure.value : failure.cause;
      if (!pauseAttempted) {
        pauseAttempted = true;
        try { globalPauseConfirmed = resultKind(fn.pause.call(host, error)) === 'ok'; } catch (_) {}
      }
      return {...blocked(),result:actionResult,actionConfirmed,failure:failureReason(failure)};
    }
    function run(action) {
      if (uncertain) return blocked();
      if (busy) return {ok:false,code:'busy',definite:true,stage,reason:'A power change is already in progress.'};
      if (typeof action !== 'function') return {ok:false,code:'refused',definite:true,stage:'action',reason:'A synchronous guarded policy action is required.'};
      busy = true;
      let actionResult, actionConfirmed = false; let xpAdmitted = false;
      try {
        // Preflight is nonwriting, before any boundary. Even throw/Promise is a
        // refusal here, not an excuse to acquire a hold or invoke global pause.
        try { step('preflight'); }
        catch (failure) { code = 'refused'; reason = 'Power change preflight was not confirmed.'; return {ok:false,code,definite:true,stage:'preflight',reason,failure:failureReason(failure)}; }
        try {
          step('hold', [true]);
          step('interestPause', [true]);
          step('syncMoney');
          step('admitXpCheckpoint');
          xpAdmitted = true;
          step('syncXp', [true]);
          stage = 'action';
          let kind;
          try { actionResult = action(); kind = resultKind(actionResult); }
          catch (cause) { throw fault('action', actionResult, false, cause); }
          if (kind !== 'ok') throw fault('action', actionResult, kind === 'definite');
          actionConfirmed = true;
          finish(xpAdmitted);
          code = 'committed'; reason = '';
          return {ok:true,code,result:actionResult};
        } catch (failure) {
          // Only pre-action/PROVEN pre-policy-write validation may clean up.
          // After action success, ANY resume failure latches, even "definite".
          if (failure.definite && !actionConfirmed) {
            try { finish(xpAdmitted); }
            catch (cleanupFailure) { return latch(cleanupFailure, actionResult, actionConfirmed); }
            code = 'refused'; reason = 'Power policy validation refused before a policy write; confirmed checkpoints were retained.';
            return {ok:false,code,definite:true,stage:failure.stage,reason,result:actionResult,failure:failureReason(failure)};
          }
          return latch(failure, actionResult, actionConfirmed);
        }
      } finally {
        busy = false;
        if (!uncertain) stage = 'idle';
      }
    }
    return Object.freeze({run,status});
  }
  // Native earning checkpoints must await the existing four-lock owner. The
  // async path is a SEPARATE explicit authority,
  // selected once by the app, not a Promise-conversion of the legacy protocol.
  function createAsync(host) {
    if (!host || !['object','function'].includes(typeof host)) throw new TypeError('A native asynchronous power-boundary host is required.');
    const fn = Object.create(null);
    for (const name of REQUIRED) {
      const callback = host[name];
      if (typeof callback !== 'function') throw new TypeError('Missing native power-boundary host.' + name);
      fn[name] = callback;
    }
    const NativePromise = Promise, nativePrototype = NativePromise.prototype, nativeThen = nativePrototype.then;
    const species = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species);
    let busy = false, held = false, holdConfirmed = true, uncertain = false;
    let stage = 'idle', code = 'idle', reason = '', pauseAttempted = false, globalPauseConfirmed = false;
    function status() { return Object.freeze({busy,held,holdConfirmed,uncertain,stage,code,reason,pauseAttempted,globalPauseConfirmed}); }
    function fault(at, value, definite, cause) { return {stage:at,value,definite,cause}; }
    function failureReason(failure) {
      if (!failure) return undefined;
      const cause = failure.cause;
      if (cause !== undefined && cause !== null) {
        if (typeof cause === 'string' && cause) return cause;
        if (typeof cause.message === 'string' && cause.message) return cause.message;
      }
      return failure.value;
    }
    function admitted(value) {
      const kind = resultKind(value);
      if (kind !== 'unknown') return {value,kind};
      // NEVER await an arbitrary return value or read/call its .then. Only the
      // captured same-realm intrinsic Promise protocol is admitted explicitly;
      // own then/constructor overrides, subclasses and forged thenables refuse.
      const constructor = Object.getOwnPropertyDescriptor(nativePrototype, 'constructor');
      const currentSpecies = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species);
      if (!value || typeof value !== 'object' || Object.getPrototypeOf(value) !== nativePrototype ||
          Object.getOwnPropertyDescriptor(value, 'then') || Object.getOwnPropertyDescriptor(value, 'constructor') ||
          !constructor || constructor.value !== NativePromise || constructor.get || constructor.set ||
          !currentSpecies || currentSpecies.get !== species.get || currentSpecies.set !== species.set || currentSpecies.value !== species.value)
        throw new TypeError('Native power callbacks require own-data results or a trusted intrinsic Promise.');
      return new NativePromise((resolve,reject) => {
        nativeThen.call(value, result => {
          try { resolve({value:result,kind:resultKind(result)}); } catch (error) { reject(error); }
        }, reject);
      });
    }
    async function step(name, args = []) {
      stage = name; let value, kind;
      try { const result = await admitted(fn[name].apply(host, args)); value = result.value; kind = result.kind; }
      catch (cause) { throw fault(name, value, false, cause); }
      if (kind !== 'ok') throw fault(name, value, kind === 'definite');
      // Wrap opaque data: returning a callback record directly from async code
      // would perform a second, uncontrolled then lookup/assimilation.
      return {value};
    }
    function discardPendingControl(value) {
      // Invalid async CONTROL results are never awaited. A trusted rejected
      // Promise still needs a rejection observer so it cannot escape as an
      // unhandled job after the permanent latch. No getter/thenable admission.
      try { const pending = admitted(value); if (Object.getPrototypeOf(pending) === nativePrototype) nativeThen.call(pending, () => {}, () => {}); } catch (_) {}
    }
    function controlHold(value) {
      stage = 'hold'; held = value; holdConfirmed = false;
      let result, kind;
      try { result = fn.hold.call(host, value); kind = resultKind(result); }
      catch (cause) { throw fault('hold', result, false, cause); }
      if (kind !== 'ok') { discardPendingControl(result); throw fault('hold', result, false); }
      holdConfirmed = true;
    }
    function actualXpPaused() {
      stage = 'xpPaused'; let value;
      try { value = fn.xpPaused.call(host); }
      catch (cause) { throw fault('xpPaused', value, false, cause); }
      if (typeof value !== 'boolean') { discardPendingControl(value); throw fault('xpPaused', value, false); }
      return value;
    }
    async function finish(xpAdmitted) {
      if (xpAdmitted) await step('syncXp', [actualXpPaused()]);
      controlHold(false);
      await step('syncMoney');
      await step('interestPause', [false]);
      await step('refreshMarket');
    }
    function blocked() { return {ok:false,code:'uncertain',uncertain:true,held:true,holdConfirmed,stage,reason}; }
    async function latch(failure, actionResult, actionConfirmed) {
      uncertain = true; code = 'uncertain'; stage = failure.stage;
      reason = 'Power change is unconfirmed at ' + stage + '. Keep saved data; reload safely. Do not retry or roll back.';
      const reassert = !held || !holdConfirmed; held = true;
      if (reassert) {
        holdConfirmed = false;
        try { const result = fn.hold.call(host, true); holdConfirmed = resultKind(result) === 'ok'; if (!holdConfirmed) discardPendingControl(result); } catch (_) {}
      }
      const error = new Error(reason); error.code = 'power-uncertain'; error.stage = stage;
      error.cause = failure.cause === undefined ? failure.value : failure.cause;
      if (!pauseAttempted) {
        pauseAttempted = true;
        try { globalPauseConfirmed = (await admitted(fn.pause.call(host, error))).kind === 'ok'; } catch (_) {}
      }
      return {...blocked(),result:actionResult,actionConfirmed,failure:failureReason(failure)};
    }
    async function run(action) {
      if (uncertain) return blocked();
      if (busy) return {ok:false,code:'busy',definite:true,stage,reason:'A power change is already in progress.'};
      if (typeof action !== 'function') return {ok:false,code:'refused',definite:true,stage:'action',reason:'A guarded native policy action is required.'};
      // Set authority before the FIRST await, including a pending preflight.
      busy = true; let actionResult, actionConfirmed = false; let xpAdmitted = false;
      try {
        try { await step('preflight'); }
        catch (failure) { code = 'refused'; reason = 'Power change preflight was not confirmed.'; return {ok:false,code,definite:true,stage:'preflight',reason,failure:failureReason(failure)}; }
        try {
          controlHold(true);
          await step('interestPause', [true]);
          await step('syncMoney');
          await step('admitXpCheckpoint');
          xpAdmitted = true;
          await step('syncXp', [true]);
          stage = 'action'; let kind;
          try { const result = await admitted(action()); actionResult = result.value; kind = result.kind; }
          catch (cause) { throw fault('action', actionResult, false, cause); }
          if (kind !== 'ok') throw fault('action', actionResult, kind === 'definite');
          actionConfirmed = true; await finish(xpAdmitted); code = 'committed'; reason = '';
          return {ok:true,code,result:actionResult};
        } catch (failure) {
          if (failure.definite && !actionConfirmed) {
            try { await finish(xpAdmitted); }
            catch (cleanupFailure) { return await latch(cleanupFailure, actionResult, actionConfirmed); }
            code = 'refused'; reason = 'Power policy validation refused before a policy write; confirmed checkpoints were retained.';
            return {ok:false,code,definite:true,stage:failure.stage,reason,result:actionResult,failure:failureReason(failure)};
          }
          return await latch(failure, actionResult, actionConfirmed);
        }
      } finally { busy = false; if (!uncertain) stage = 'idle'; }
    }
    return Object.freeze({run,status});
  }
  return Object.freeze({create,createAsync});
}));
