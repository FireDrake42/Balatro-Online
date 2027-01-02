# Poker Table (Balatro Online)

A local-first poker-card game. Original browser implementation; no
real-money gambling. Play `index.html` (or deploy this folder as-is).

## Serving & caching (Vercel bandwidth)

The game code is bundled into a few **MAIN files** with content-hash
filenames, served with 1-year `immutable` cache headers (`vercel.json`),
and cached **on the player's device** by the service worker (`sw.js`):

| File | Contents |
| --- | --- |
| `index.html` | The table page (markup + inline auth/boot/pack-shell scripts) |
| `main.<hash>.js` | All index-page scripts, verbatim, in original order (incl. the two originally-`defer` scripts, now at the end) |
| `main.<hash>.css` | All index-page stylesheets, verbatim, in original link order |
| `sw.js` | Service worker: on-device cache + pack server (below) |
| `game-1.pack`, `game-2.pack` | Everything else, byte-for-byte: `originalgames/*.html` + their `games.<hash>.js/css`, Combo Lab, cabinet and arcade pages, manual-recovery page + `recovery.<hash>.js`, utility pages, pinned `manual-recovery-host.js` / `manual-restoration-model.js` / `view-options-r172.js`, `local-storage-backup-v1.js`, all MP3/M4A/MP4 music & video, fonts, portraits and icons |
| `icon-192.png` etc. | PWA/manifest icons (must stay physical files) |

Inside the packs, three files keep their separate `<script>` tags exactly
as before (their bytes are packed, their tags/pins/timing are unchanged):

* `manual-restoration-model.js` and `manual-recovery-host.js` — the
  recovery host reads its own `<script>` tag's `data-sha256` pin.
* `view-options-r172.js` in `originalgames/` pages — the only non-`defer`
  script there; it must run during parsing, before the deferred bundle.

Duplicates removed losslessly: byte-identical MP3s under `audio/r174/`
(references now point at the root copies; the 5 unique r174 tracks stay),
byte-identical font duplicates at the root (the `assets/fonts/` copies are
the ones `fonts.css` uses), the never-loaded embedded-audio copy
`music-assets.js` (its tracks exist as MP3 files), superseded pre-r172
revisions that no page loads, and stale patch/QA manifests. No audio,
video, image or font was re-encoded — quality and points are unchanged.

Bug fixed: the root mini-game pages (`snake.html`, `dodge-slimes.html`, …)
were stale snapshots whose 38 SRI hashes each no longer matched the shared
scripts, so browsers blocked them entirely. They are now tiny redirect
stubs to the working `originalgames/<name>.html` versions.

## Editing the bundles

Each bundle section is marked `/* ==== original-file.js ==== */` and is
byte-for-byte the original file. Packed files are plain files again after
`python3 tools/build-bundles.py --unpack` (edit any of them, then
`--pack` to rebuild `game-1.pack`/`game-2.pack` and the `sw.js` index).
To change code inside the physical `main.<hash>.js`, edit the section in
place, then run:

```
python3 tools/build-bundles.py --repack
```

That renames the bundle to its new content hash and patches every page,
`sw.js` and `vercel.json` reference (including SRI integrity). Bump the
`VERSION` string in `sw.js` as well. The full pre-bundle sources remain in
git history (commit before this compression), and
`tools/build-bundles.py` (without `--repack`) regenerates everything from
them. Known cosmetic note: the hidden startup-trace HUD in `index.html`
(`bo-r4-*`) still lists the old per-file names; it is diagnostics-only,
invisible in normal play.

## Layout

* `index.html` + `main.<hash>.js/css` — the table page and its bundles
* `game-1.pack` / `game-2.pack` — all other pages (arcade mini-games in
  `originalgames/`, standalone `arcade-*.html` cabinets, Combo Lab,
  manual recovery, cabinet and utility pages), their JS/CSS bundles, and
  the unchanged originals of all music (`*.mp3`/`*.m4a`), survey videos
  (`*.mp4`), fonts (`assets/fonts/*.ttf`) and portraits — served by
  `sw.js` at their original URLs, byte-for-byte
* Licenses/credits: all texts consolidated verbatim in `LICENSES.md`
* `game-1.pack` / `game-2.pack` — every other file (mini-game and utility
  pages, their JS/CSS bundles, all music/video/fonts/images), packed
  losslessly and served at its original URL by the service worker.
  Run `python3 tools/build-bundles.py --unpack` to get the plain files
  back for editing, edit, then `--pack` to rebuild the packs.


---

## iPad / hosting setup (formerly IPAD-SETUP.md, verbatim)

# Poker Table — Darts + Levels 50–100 website

## Protect your existing saves

This is a complete static website, not a deployment, account or automatic update.
An attachment does not change an already hosted website. Export a private JSON
backup of each important slot before updating. Keep the SAME existing origin and
directory, and replace the complete website bundle together. Never clear site
storage, reset a slot or move to another domain to install an update.

Close every older game/survey tab and Home Screen window after finishing pending
actions. Reopen the approved HTTPS URL online to obtain the complete update.
A failed, incomplete or mixed release must not replace the active offline bundle.
Do not minify, rewrite or inject into the packaged files: their exact bytes are
verified. Serve JavaScript and media with their correct MIME types, the manifest
as application/manifest+json, and sw.js with revalidation/no-cache.

## What is in this update

- Native 501 Darts: moving aim, three-dart visits, double-out, whole-visit busts,
  Emerald's visible dart turns and per-dart saved receipts.
- The final agreed Level 50–100 costs, experience-interest caps/cadences and
  critical interest payments. Boosts apply before the nominal cap; a genuine
  critical doubles that capped payment. Level 57 adds a relative 10% to the
  existing 1.25 luck multiplier, for 1.375 total. Level 59 normal starting money
  is $10; special-deck starting-money rules remain.
- 100 Foods, three saved offers and a ticket per two newly completed whole Antes.
  Purchases use the native run transaction; refresh/reload is not a reroll.
- Original late music and game sound effects respect gesture, mute, volume,
  visibility and motion preferences. Audio requires a trusted user gesture.
- Level 61 table presentation and Level 62's six additional local, licensed fonts.
  Existing font/colour preferences are retained; locked fonts are inactive rather
  than erased. Font and music attribution/licences remain in this website.
- Public-context Emerald responses for the native cardgames. These use authored
  English rule-based grammar, not an online chatbot or hidden-card predictions;
  existing quotes, translations and legacy rules remain available.
- Completing all ten goals hides that arcade campaign immediately. After 24 hours
  a new fictional title, goals and XP/coin rewards use the same original engine.
  This is not a downloaded third-party game or a claim of new mechanics. Each
  campaign has its own journal; earlier paid receipts and source proofs stay.
  Old completed saves without a known completion time begin a conservative
  24-hour wait when safely recognised. History is bounded: if full, new campaigns
  are refused rather than deleting paid history. Existing partial campaigns keep
  their original start, seed and 30-day expiry; unstarted offers refresh every
  14 days. Local clocks and hashes are consistency guards, not server anti-cheat.
- Exact Level 100 choices. Continue retains the current save. Starting from save
  file 2 never silently deletes or resets an occupied slot: opening its existing
  progress needs a separate explicit choice. Typed slot deletion stays separate.

Tutorial / Emerald's Revenge follow-on work is not part of this first package.
All currencies, prizes, cards and games are fictional. No real-money gambling.

## Browser, slots and uncertain saves

Progress belongs to this browser and origin. Safari and a Home Screen web app may
have different storage contexts; another device or domain does not inherit it.
JSON/cloud transfer replaces only the selected slot, not every slot. Account login
is shared by the browser but is not archived in individual slots. Cloud actions
contact the configured service only when explicitly requested.

Modern same-origin Web Locks are required for safe slot replacement and standalone
arcade saving. Original Games must launch from their native main-site offer, not
by opening a downloaded game HTML file. Their pages write only a slot/generation/
offer-specific gameplay journal; the main app alone verifies and pays milestones.
No hidden/offline minigame earnings are promised. A previously paid journal that
is missing or inconsistent is not silently reinitialised.

If a write/readback becomes uncertain, that session pauses permanently. Do not
retry a payment, refund, reset, clear data or bypass the owner guard. Keep the
private backup and browser data; reload safely to confirm what actually saved.
A confirmed transport receipt, website publication and physical-device operation
are separate facts.

## Safari / Home Screen

1. Open the parent-approved HTTPS game URL directly in Safari.
2. Use Share → Add to Home Screen if wanted.
3. Open online once and let offline setup finish before trying offline mode.
4. Tap an audio control to permit sound; keep your existing mute/volume choices.

The offline worker caches only this exact named static release. It does not cache
private saves, cross-origin requests, unknown URLs or queries. Updates wait until
old clients close; they do not forcibly replace a live hand. Repair accepts only
an entire checksum-identical bundle, never a mixture of releases. Cache cleanup
is restricted to this app's own prefix and hosting directory, not localStorage.

An HTML attachment or Files/Telegram preview is not an installable Safari URL.
Insecure LAN HTTP does not enable service workers; localhost is only an exception
on that same device. File/content previews and unsupported browsers have no
universal storage-durability guarantee. Browsers can evict storage, so keep exports.
Local automated Chromium evidence is not a physical iPad/Safari/Android test,
and numerical audio checks are not a human listening test.
