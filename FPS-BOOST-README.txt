DANI'S TABLE - FPS BOOST UPDATE

This is an update, NOT a standalone copy of the game. It includes 239 game files and relies on all 48 exact unchanged files from the previous Poker and Slots XP / Bankroll update. Keep their folder paths unchanged. FPS-BOOST-MANIFEST.json lists the exact required files, lengths and SHA-256 hashes.

1. Export your save first from Settings and keep a backup somewhere safe.
2. Close all old game tabs and installed PWA windows at that address.
3. Check that your existing game folder has all 48 required unchanged files. Extract the game files into that same folder, preserving subfolders and replacing the matching files together. Do not delete the folder, mix old and new scripts, or open the update in a separate empty folder.
4. Reopen at the same origin (same protocol, host and port). Keep your browser data and save slots; do not reset or clear site data. If a file is missing or a save looks wrong, stop and keep your backup rather than starting over.
5. Open Settings > Performance and click Boost FPS. ON reduces some decorative animation work. It resets OFF on reload and does not change the separate FPS counter setting.

This ZIP has not been deployed. A higher FPS is not guaranteed. The local benchmark did not show faster headless frame callback cadence. All 54 mapped regression tests passed.

The local Chrome capture confirmed that the toggles left save data alone, Boost became inactive on reload, and the running Bankroll timer carried on. The full smoke script did not pass: an extra equality check stopped on normal visible-time accounting after reopening the slot. The recorded data were checked separately. The Settings button's accessibility state after reload and the final live request checks were not reached. Live-site, offline/PWA install, physical-device performance and audible output were not tested.
