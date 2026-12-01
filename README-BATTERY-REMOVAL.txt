BATTERY REMOVAL - Small Patch

This removes the fictional battery: no charge, drain, upgrades, battery
UI or Low Power feature limits. Old battery data remains inactive in
your save. There is no save reset, migration or refund for removal.
Your individual feature choices stay saved. The real-device battery
chip bonus is unchanged. Bankroll Cancel and the existing FPS Boost
stay in the game. A stronger FPS Boost is NOT in this update.

INSTALL - merge, don't replace the website
1. Export every occupied save slot first. Check that each backup file
   downloaded, is non-empty and opens as JSON. Keep the files offline.
2. Close ALL old game and survey tabs and installed game app (PWA)
   windows before updating. Keep them closed until the whole merge is done.
3. Merge all 46 web files into the EXISTING website root, preserving
   their folders. This patch is for the prior Stronger FPS Boost Small
   Patch build. Replace only the matching files; keep all other files and
   media. The README and SHA256SUMS are for reference, not website files.
   Keep the same website address (scheme, host and port). Don't clear
   browser data, delete the project or install this as a new site.
4. Open the same site and let its site worker update. If the old battery
   still shows, close all game/survey/PWA windows again and reopen.
   Check that the battery UI is gone and your progress, slots and choices
   are still there. FPS Boost starts OFF after reload; turn it on manually
   if you want to use it. If progress looks wrong, stop and keep backups.

Don't go back to older code on the same saved site: an old build may
bring the retired battery back. That kind of downgrade isn't supported.
A Vercel storage/quota warning isn't a save deletion notice. This ZIP
changes no account, quota or billing, and nothing was deployed with it.
The existing Settings notes grouping issue is unchanged.

Tested in desktop Chrome with isolated saves: 52/208-card native play,
paused ON/OFF earning clocks and absent sessions, Lv20 switches, save
slots, export/restore and rejection of bad saves, and second-tab write
protection. Actual installed-PWA update, manual recovery fault tests,
live locales, battery hardware and phone FPS were not tested.

SHA256SUMS.txt lists SHA-256, byte size and path for the 46 web files
and this README. It does not list itself.
