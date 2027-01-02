# Poker Table (Balatro Online)

A local-first poker-card game. Original browser implementation; no
real-money gambling. Play `index.html` (or deploy this folder as-is).

## Serving & caching (Vercel bandwidth)

The game code is bundled into a few **MAIN files** with content-hash
filenames, served with 1-year `immutable` cache headers (`vercel.json`),
and cached **on the player's device** by the service worker (`sw.js`):

| File | Contents |
| --- | --- |
| `main.<hash>.js` | All index-page scripts, verbatim, in original tag order |
| `main-late.<hash>.js` | The two scripts that were originally `defer` (timing kept) |
| `main.<hash>.css` | All index-page stylesheets, verbatim, in original link order |
| `games.<hash>.js` / `.css` | Shared scripts/styles for `originalgames/*.html` |
| `combo.<hash>.js` / `.css` | Combo Lab page |
| `cabinet.<hash>.js` / `.css` | Cabinet pages (`prism-lock.html`, …) |
| `recovery.<hash>.js` | Manual-recovery page middle scripts |

First visit transfers the bundles once (gzip/brotli by the host). Every
repeat visit is served from the browser/Service-Worker cache — the only
network traffic is the small `index.html` revalidation. Audio/video files
are likewise cached on-device after first play (the service worker answers
`<audio>` Range requests from the stored whole file). Saves stay in
`localStorage` and are never touched by the cache.

Two files intentionally stay separate, exactly as before:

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
byte-for-byte the original file. To change game code, edit the section in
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

* `index.html` — the table (markup + inline auth/boot scripts + bundles)
* `originalgames/*.html` — arcade mini-games (shared `games.*` bundle)
* `arcade-*.html` — standalone single-file cabinets
* `manual-recovery.html`, `combo-lab.html`, cabinet/utility pages
* `*.mp3`, `*.mp4`, `*.m4a` — music & survey videos (unchanged originals)
* `assets/fonts/` — SIL/OFL fonts (see the `*-COPYRIGHT.txt` files there)
* Licenses/credits: `DEADLY-ROULETTE-LICENSE.md`,
  `MACLEOD-PLAYER36-LICENSES.md`, `PACK-MUSIC-CREDITS.md`, `IPAD-SETUP.md`
