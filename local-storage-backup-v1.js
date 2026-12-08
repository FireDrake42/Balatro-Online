/* Standalone recovery for the 12-key iPad census. No game, account or network APIs. */
(() => {
  'use strict';
  const format = 'balatro-localstorage-full', version = 1, limit = 16 * 1024 * 1024;
  const p = 'danis-table.', marker = p + 'manual-recovery.journal.v1';
  const expected = new Set([
    'profile.v1', 'run.v1', 'settings.v1', 'daily-tasks.v1', 'daily-streak.v1', 'cloud-local-backup.v1',
    'save-slots.v1', 'save-slots.legacy.v1', 'survey-reset.v1', 'bankroll-materials.v1',
    'bankroll-materials.backup.v1', 'bankroll-materials.journal.v1'
  ].map(k => p + k));
  // The original r172 owner refuses startup when this manual journal exists.
  // No other recovery tool should be used with this tool's interrupted marker.
  const lockNames = ['profile.v1.writer', 'save-slots.survey-gate.v1', 'profile.v1',
    'daily-streak.v1', 'daily-tasks.v1', 'bankroll-materials.v1'].map(k => p + k);
  const $ = id => document.getElementById(id), output = $('manifest'), text = new TextEncoder();
  const restore = document.body.dataset.view === 'restore';
  const order = (a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  const insist = (truth, message) => { if (!truth) throw Error(message); };
  const same = (a, b) => a.length === b.length && a.every((r, i) => r[0] === b[i][0] && r[1] === b[i][1]);
  const supported = isSecureContext && window.top === window && !!window.crypto?.subtle &&
    (location.origin === 'https://balatro-online.vercel.app' || location.hostname === '127.0.0.1');
  const lockable = !!navigator.locks?.request;
  let epoch = 0, busy = false, halted = false, prepared = null, download = null;

  function status(state, message) {
    $('status').dataset.state = state;
    $('status').textContent = message;
  }
  function bank() {
    const n = localStorage.length, rows = [], seen = new Set();
    for (let i = 0; i !== n; ++i) {
      const k = localStorage.key(i);
      insist(typeof k === 'string' && !seen.has(k), 'Storage changed during enumeration.');
      const v = localStorage.getItem(k);
      insist(typeof v === 'string', 'A storage entry disappeared during enumeration.');
      seen.add(k);
      rows.push([k, v]);
    }
    insist(localStorage.length === n, 'Storage count changed during enumeration.');
    return rows.sort(order);
  }
  function stable(token, rows) {
    insist(token === epoch && document.visibilityState === 'visible', 'Page or storage access changed. Verify again in the foreground.');
    if (rows) insist(same(rows, bank()), 'The origin changed since the first read. Close other game tabs and verify again.');
  }
  function locked(fn, index = 0) {
    if (index === lockNames.length) return fn();
    return navigator.locks.request(lockNames[index], {mode:'exclusive', ifAvailable:true}, lock => {
      insist(lock, 'Another site tab owns a save lock. Close all game, survey and game-tool tabs, then try again.');
      return locked(fn, index + 1);
    });
  }
  const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), n => n.toString(16).padStart(2, '0')).join('');
  const restorable = rows => rows.length === expected.size && rows.every(r => expected.has(r[0]));
  async function describe(values) {
    let totalUtf8Bytes = 0, totalUtf16CodeUnits = 0;
    const entries = [];
    for (const [key, value] of values) {
      const bytes = text.encode(value), keyUtf8Bytes = text.encode(key).length;
      totalUtf8Bytes += keyUtf8Bytes + bytes.length;
      totalUtf16CodeUnits += key.length + value.length;
      entries.push({key, keyUtf8Bytes, valueUtf8Bytes:bytes.length, valueSha256:await digest(bytes)});
    }
    // JSON well-formed encoding preserves lone UTF-16 surrogates, which a
    // TextEncoder hash of the raw string alone cannot distinguish from U+FFFD.
    const snapshotSha256 = await digest(text.encode(JSON.stringify([format, version, location.origin, values])));
    return {format, version, origin:location.origin, keyCount:values.length, totalUtf8Bytes, totalUtf16CodeUnits, snapshotSha256, entries};
  }
  function manifest(m, fileSha) {
    const quote = value => JSON.stringify(value).replace(/[\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
    output.value = [
      `Balatro localStorage backup · format ${m.version}`, `Origin: ${m.origin}`,
      `Keys: ${m.keyCount} · UTF-8 bytes (names + values): ${m.totalUtf8Bytes} · UTF-16 code units: ${m.totalUtf16CodeUnits}`,
      `Exact snapshot SHA-256: ${m.snapshotSha256}`, `File SHA-256: ${fileSha}`, '',
      ...m.entries.flatMap(r => [`${quote(r.key)} — ${r.keyUtf8Bytes + r.valueUtf8Bytes} B (${r.keyUtf8Bytes} name + ${r.valueUtf8Bytes} value)`, `  value SHA-256: ${r.valueSha256}`])
    ].join('\n');
    $('details').hidden = false;
  }
  const encode = pack => JSON.stringify(pack) + '\n';
  const sentinel = pack => `${format}/v${version}:${pack.manifest.snapshotSha256}`;

  function classification(rows, pack) {
    if (rows.length === 0) return 'empty';
    if (same(rows, pack.values)) return 'same';
    if (rows.some(([k, v]) => k === marker && v === sentinel(pack))) {
      const target = new Map(pack.values);
      if (rows.every(([k, v]) => k === marker || target.get(k) === v)) return 'resume';
    }
    throw Error('This non-empty origin is not the same verified snapshot. Nothing was overwritten. Do not clear it based on this file.');
  }
  async function verify(file) {
    insist(file && file.size > 0 && file.size <= limit, 'Choose a non-empty backup file under 16 MiB.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    let raw, pack;
    try { raw = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes); pack = JSON.parse(raw); }
    catch (_) { throw Error('Backup is not intact UTF-8 JSON. No data was written.'); }
    insist(pack?.manifest?.format === format && pack.manifest.version === version, 'Unsupported backup format or version.');
    insist(pack.manifest.origin === location.origin, 'Backup belongs to a different origin.');
    insist(Array.isArray(pack.values) && pack.values.length === expected.size, 'Backup must contain exactly the 12 known storage entries.');
    insist(pack.values.every((r, i) => Array.isArray(r) && r.length === 2 &&
      typeof r[0] === 'string' && typeof r[1] === 'string' && expected.has(r[0]) &&
      (i === 0 || order(pack.values[i - 1], r) === -1)), 'Unknown, repeated or out-of-order storage name.');
    const m = await describe(pack.values);
    insist(raw === encode({manifest:m, values:pack.values}), 'Backup bytes, hashes or counts do not match the manifest.');
    return {pack, fileSha:await digest(bytes)};
  }

  function disarm() {
    prepared = null;
    if (restore) { $('consent').checked = false; $('confirm').disabled = true; $('consent').disabled = true; }
    else {
      if (download) URL.revokeObjectURL(download);
      download = null;
      $('download').hidden = true;
      $('download').removeAttribute('href');
    }
  }
  function refresh() {
    $('prepare').disabled = !supported || busy || halted || (restore && !lockable);
    if (restore) {
      $('file').disabled = busy || halted || !supported || !lockable;
      $('consent').disabled = busy || halted || !prepared || prepared.kind === 'same';
      $('confirm').disabled = $('consent').disabled || !$('consent').checked;
      $('confirm').textContent = prepared?.kind === 'resume' ? 'Finish this same interrupted restore' : 'Restore to this empty origin';
    }
  }
  function invalidate() {
    ++epoch;
    if (prepared) { disarm(); status('stale', 'The origin or page changed. Prepare or verify again before using this tool.'); }
  }
  window.addEventListener('storage', e => { if (e.storageArea === localStorage) invalidate(); });
  window.addEventListener('pagehide', invalidate);
  navigator.serviceWorker?.addEventListener('controllerchange', invalidate);

  $('select').addEventListener('click', () => { output.focus(); output.select(); output.setSelectionRange(0, output.value.length); });
  async function action(event, fn) {
    if (!event.isTrusted || busy || halted || !supported) return;
    busy = true;
    refresh();
    try { await fn(epoch); }
    catch (error) {
      disarm();
      status(halted ? 'stopped' : 'refused', halted ?
        'Restore stopped after a write was attempted. Do not open the game or erase anything. Keep the backup; reload this restore tool and verify the same file. If it refuses, ask for help.' :
        (error instanceof DOMException ? 'The browser refused storage or file access. Nothing was written.' : error.message));
    } finally { busy = false; refresh(); }
  }
  $('prepare').addEventListener('click', event => action(event, async token => {
    disarm(); output.value = ''; $('details').hidden = true;
    if (restore) {
      insist(lockable, 'This browser cannot take the original save locks.');
      status('working', 'Checking file bytes and current origin…');
      const {pack, fileSha} = await verify($('file').files[0]);
      await locked(() => {
        stable(token);
        const rows = bank(); stable(token, rows);
        const kind = classification(rows, pack);
        manifest(pack.manifest, fileSha);
        prepared = {pack, kind, rows};
        status('verified-' + kind, kind === 'same' ? 'File verified: all 12 entries exactly match this origin. No writes needed or made.' :
          kind === 'empty' ? 'File verified: this origin is empty. Compare the saved SHA-256 before restoring.' :
          'File verified: this is the same interrupted restore. Only missing entries can be written.');
      });
      return;
    }
    status('working', 'Reading every localStorage entry and calculating checksums…');
    const capture = async () => {
      stable(token);
      const values = bank(), m = await describe(values), bytes = text.encode(encode({manifest:m, values}));
      insist(bytes.length <= limit, 'Backup exceeds this tool’s 16 MiB file limit. Do not clear website data.');
      const fileSha = await digest(bytes);
      stable(token, values);
      manifest(m, fileSha);
      prepared = {rows:values};
      download = URL.createObjectURL(new Blob([bytes], {type:'application/json'}));
      const a = $('download'); a.href = download; a.download = `Balatro-full-backup-${m.snapshotSha256.slice(0, 12)}.json`; a.hidden = false;
      const complete = restorable(values) && lockable;
      status(complete ? 'captured' : 'capture-only', complete ?
        'Captured all 12 expected entries. Download the file and verify it against this origin. Do not clear yet.' :
        'Captured every visible entry, but the key list or save-lock support differs. This is for preservation only. Do not clear website data.');
    };
    if (lockable) await locked(capture); else await capture();
  }));

  if (!restore) $('download').addEventListener('click', event => {
    try { insist(event.isTrusted && prepared && !busy, 'Prepare a fresh backup first.'); stable(epoch, prepared.rows); }
    catch (error) { event.preventDefault(); disarm(); status('refused', error.message); }
  });
  else {
    $('file').addEventListener('change', () => { ++epoch; disarm(); $('details').hidden = true; status('ready', 'Selected file. Tap Verify file; this does not write anything.'); refresh(); });
    $('consent').addEventListener('change', refresh);
    $('confirm').addEventListener('click', event => action(event, async token => {
      const proof = prepared;
      insist(proof && proof.kind !== 'same' && $('consent').checked, 'Verify the file and confirm the closed-tab checklist first.');
      await locked(() => {
        stable(token, proof.rows);
        insist(classification(proof.rows, proof.pack) === proof.kind, 'The restore state changed after verification.');
        const fence = sentinel(proof.pack), values = proof.pack.values;
        // A crash mid-copy must not turn a partial origin into a bootable bank.
        halted = true;
        if (proof.kind === 'empty') localStorage.setItem(marker, fence);
        insist(localStorage.getItem(marker) === fence, 'Could not confirm the restore marker.');
        for (const [key, value] of values) {
          const current = localStorage.getItem(key);
          insist(current === null || current === value, 'A value changed during the restore.');
          if (current === null) localStorage.setItem(key, value);
          insist(localStorage.getItem(key) === value, 'Read-back failed.');
        }
        stable(token, [...values, [marker, fence]].sort(order));
        localStorage.removeItem(marker);
        stable(token, values);
        halted = false;
        disarm();
        status('restored', 'Restored and read back all 12 entries exactly. Keep the backup. Verify once more before opening the game.');
      });
    }));
  }
  if (!supported || restore && !lockable) status('refused', 'Use the secure game origin, in its own tab with SHA-256 and browser save locks. Do not clear data.');
  refresh();
})();
