# GymApp

A private, offline health tracker: gym attendance, push/pull/legs workout logs,
food and protein, Boditrax body-composition scans, and goal projections.

Built for one person, one phone. No accounts, no server, no sync, no tracking.
All data stays in the browser's local storage on the device.

## Status

Built and tested locally: all seven screens, zero console errors, data survives
a reload, the service worker registers and the app loads with the network off.
Not yet deployed — see `docs/ROADMAP.md` stage 7.

## Boditrax scans

Export your account from the Boditrax app and pick the CSV in **Body → Import
from Boditrax**, exactly as it downloads. Nothing needs trimming or converting.
Scans already stored are recognised, so re-importing the same file changes
nothing — the fortnightly routine is export, pick, confirm.

The export also contains the account email and login IP addresses. Those are
discarded by the parser and never stored. The raw export is gitignored.

## Running it locally

Open `index.html` in a browser. That's all — there is no build step and no
dependencies.

## Installing it on the iPhone

The app must be served over HTTPS once so iOS will let it run offline
afterwards. GitHub Pages is the chosen host.

1. Create a GitHub repository and push this folder to it.
2. Repository → Settings → Pages → Source: `main` branch, `/ (root)`.
3. Wait for the green tick, then open the Pages URL in **Safari** on the
   iPhone (it must be Safari, not Chrome — only Safari can install to the
   home screen on iOS).
4. Share → **Add to Home Screen**.
5. Open it from the home-screen icon once while still online, so the service
   worker finishes caching.

From then on it launches like a native app and works in airplane mode.

The installed app has **its own storage**, separate from Safari's. Anything
entered in Safari before installing — scans, weights, meals — is not there and
has to be imported again. Treat the installed app as the only copy.

## Updating it

Push the change, then open the app on the phone once while online. It checks
for a new version whenever it returns to the foreground and reloads itself
once that version takes over — provided `CACHE_VERSION` in `sw.js` was bumped.

**Settings › About** names the running build. If it is behind what you pushed,
**Reinstall the latest version** on the same card drops every cached file and
fetches the app again; it does not touch your data.

## Backups

iOS can clear local storage, and deleting the home-screen icon deletes the
data with it. Use **Settings → Export backup** every couple of weeks and keep
the JSON file in Files or OneDrive. **Settings → Import** restores it.
