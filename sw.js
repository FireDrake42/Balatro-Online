/* Emergency online-only worker: keeps no cached files at all so the browser
   has its full storage budget for saves. Restores offline support when the
   device has room again. */
'use strict';
const VERSION = 'bankroll-kart-test-2d7e27f7c1f6-online-only';
self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const names = await caches.keys();
      for (const name of names) { try { await caches.delete(name); } catch (_) {} }
    } catch (_) {}
    try { await self.clients.claim(); } catch (_) {}
  })());
});
