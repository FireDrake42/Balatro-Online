/* Poker Table service worker: cache on the player's device so repeat visits
   transfer (almost) nothing from the host - this is what keeps Vercel Fast
   Data Transfer usage low. The previous worker deleted every cache on every
   visit, forcing a full ~9 MB re-download of the game each time.
 *
 * Strategy:
 *  - Pages (navigations): network-first, cached copy as offline fallback.
 *  - Hashed bundles (main.<hash>.js/css etc.): cache-first, immutable -
 *    the filename changes whenever the content changes, so a cache hit can
 *    never be stale. Old versions are purged on activation.
 *  - Other same-origin static files: stale-while-revalidate (instant from
 *    cache, refreshed in the background).
 *  - Audio/video: cache-first with Range slicing, so a track downloaded
 *    once (even partially, via <audio> streaming) is stored whole on the
 *    device and replayed from cache with correct 206 responses.
 *  - Cross-origin requests (e.g. YouTube embeds) are never intercepted.
 * Saves live in localStorage, not in Cache Storage, and are never touched.
 * Bump VERSION (or re-run tools/build-bundles.py --repack) on each release.
 */
'use strict';
const VERSION = 'poker-table-v1-db13b31706ba';
const CORE = [
  './',
  './index.html',
  './main.db13b31706ba.js',
  './main-late.7ecddc7768b9.js',
  './main.412a088582fb.css',
  './games.cc16c8986f2f.js',
  './games.1b7c361bda4e.css',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon.svg',
  './icon-apple-180.png'
];
const HASHED = /\.[0-9a-f]{12}\.(?:js|css)$/i;
const MEDIA = /\.(?:mp3|m4a|mp4|ogg|wav)$/i;

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // Cache each core file independently: one missing file must not
    // prevent the rest of the game from being available offline.
    await Promise.all(CORE.map(url =>
      cache.add(url).catch(() => {})
    ));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    try {
      const names = await caches.keys();
      await Promise.all(names
        .filter(name => name !== VERSION)
        .map(name => caches.delete(name).catch(() => {})));
    } catch (_) {}
    try { await self.clients.claim(); } catch (_) {}
  })());
});

async function putIfOk(cache, request, response) {
  if (!response || response.status !== 200) return response;
  try { await cache.put(request, response.clone()); } catch (_) {
    /* Quota full etc.: play on uncached rather than failing the request. */
  }
  return response;
}

/* Serve byte ranges from a complete cached/stored response. Browsers use
   Range requests for <audio>/<video> streaming; returning a sliced 206
   built from the whole file keeps playback identical while letting us
   store the file whole after the first fetch. */
async function sliceRange(response, rangeHeader) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader || '');
  if (!match || (!match[1] && !match[2])) return response;
  const blob = await response.blob();
  let start = match[1] === '' ? 0 : Number(match[1]);
  let end = match[2] === '' ? blob.size - 1 : Number(match[2]);
  if (match[1] === '') { // suffix range: last N bytes
    const suffix = Number(match[2]);
    start = Math.max(0, blob.size - suffix);
    end = blob.size - 1;
  }
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= blob.size) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${blob.size}`, 'Accept-Ranges': 'bytes' }
    });
  }
  end = Math.min(end, blob.size - 1);
  const body = blob.slice(start, end + 1, blob.type);
  return new Response(body, {
    status: 206,
    headers: {
      'Content-Type': blob.type || response.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Length': String(body.size),
      'Content-Range': `bytes ${start}-${end}/${blob.size}`,
      'Accept-Ranges': 'bytes'
    }
  });
}

async function handleNavigate(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    await putIfOk(cache, request, response);
    return response;
  } catch (_) {
    const cached = await cache.match(request, { ignoreSearch: true })
      || await cache.match('./index.html');
    return cached || Response.error();
  }
}

async function handleMedia(request, url) {
  const cache = await caches.open(VERSION);
  const key = url.href;
  const range = request.headers.get('range');
  let stored = await cache.match(key);
  if (!stored) {
    // Fetch the complete file (no Range header forwarded), store it whole,
    // then answer the original request from the stored copy.
    let fresh;
    try { fresh = await fetch(key); } catch (_) { return Response.error(); }
    if (!fresh || fresh.status !== 200) return fresh || Response.error();
    stored = await putIfOk(cache, key, fresh);
  }
  return range ? sliceRange(stored.clone(), range) : stored;
}

async function handleStatic(request, url) {
  const cache = await caches.open(VERSION);
  const hashed = HASHED.test(url.pathname);
  const cached = await cache.match(request);
  if (cached && hashed) return cached; // immutable: filename carries the hash
  if (cached) {
    // Stale-while-revalidate for unhashed files (manual-recovery.css, fonts,
    // icons, utility pages' scripts...): serve instantly, refresh behind.
    fetch(request).then(res => putIfOk(cache, request, res)).catch(() => {});
    return cached;
  }
  const response = await fetch(request);
  return putIfOk(cache, request, response);
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (_) { return; }
  if (url.origin !== self.location.origin) return; // never intercept cross-origin
  if (request.mode === 'navigate') {
    event.respondWith(handleNavigate(request));
  } else if (MEDIA.test(url.pathname)) {
    event.respondWith(handleMedia(request, url));
  } else if (
    request.destination === 'script' || request.destination === 'style' ||
    request.destination === 'font' || request.destination === 'image' ||
    request.destination === 'worker' || HASHED.test(url.pathname) ||
    /\.(?:js|css|png|jpg|jpeg|svg|ttf|woff2|json|webmanifest)$/i.test(url.pathname)
  ) {
    event.respondWith(handleStatic(request, url));
  }
  // Anything else (e.g. fetch() calls from game code) goes straight to the
  // network, exactly as it would without a service worker.
});
