# CLAUDE.md — GymApp

Offline-first personal health tracker for one user (Assel). Installed on an
iPhone as a home-screen web app. No backend, no accounts, no sync.

**Read `docs/` before writing code.** Every product decision is recorded there.
`docs/DECISIONS.md` is the authority when two documents disagree.

| Document | Holds |
|---|---|
| `docs/SPEC.md` | screens, flows, behaviour |
| `docs/DATA-MODEL.md` | localStorage schema v3 + seeded defaults |
| `docs/CALCULATIONS.md` | every formula, with the user's real numbers |
| `docs/DESIGN.md` | design tokens, components, motion, chart specs |
| `docs/DECISIONS.md` | decision log + rejected alternatives and why |
| `docs/ROADMAP.md` | build order |

## Hard constraints — do not break these

1. **Runs with no network.** Nothing is fetched at runtime. No CDN, no web
   fonts, no icon libraries, no analytics, no telemetry, no remote images.
   Fonts come from the iOS system stack; icons are inline SVG.
2. **No build step and no dependencies.** Vanilla HTML/CSS/JS. No npm, no
   bundler, no framework. The repo is the deployable artifact.
3. **App files live at the repository root** (`index.html`, `manifest.json`,
   `sw.js`, `css/`, `js/`, `icons/`) because GitHub Pages serves from root.
   Never move `index.html` into a subfolder. `docs/` is documentation only and
   is never fetched by the app.
4. **Bump `CACHE_VERSION` in `sw.js` on every change to any app file.** If you
   forget, the installed iPhone app keeps serving the old cached version and
   the user will think the change failed. This is the single easiest way to
   break this project. The app checks for a new build whenever it returns to
   the foreground and reloads itself once the new one takes over, so a bump
   does reach the phone — and Settings › About names the running build, which
   is the quickest way to tell a failed change from a stale cache.
5. **The user's data never leaves the device.** localStorage only. Export and
   import of JSON is a required feature, not optional — iOS can clear storage
   and deleting the home-screen icon destroys it.
6. **One tap to log a visit.** Logging attendance must never require a form,
   a confirmation or a second screen. Logging the workout is always optional
   and separate. Any change that adds friction to attendance logging is wrong.
7. **iPhone Safari is the only target.** Mobile-first single column, safe-area
   insets respected, 44px minimum touch targets. Desktop just needs to not
   look broken.

## Conventions

- **Dates** are `YYYY-MM-DD` strings in local time. Never store UTC timestamps
  for calendar days; a UTC day boundary logs a 9pm session on the wrong day.
- **The week runs Saturday → Friday.** Gym days are Sat/Mon/Tue/Wed/Thu with
  Fri and Sun as rest, so a Saturday-start week keeps the training block whole.
- **Units**: kg, cm, kcal, g, SAR. English only.
- **ES modules** in `js/`, loaded from `index.html`. Permitted because the app
  is served over HTTPS from Pages — but every module must be listed in the
  `sw.js` precache array or the app breaks offline.
- **Storage** goes through one module (`js/store.js`). Nothing else touches
  `localStorage` directly. Every write is schema-versioned and migratable.
- **Numbers shown to the user** use tabular numerals and are rounded at the
  display layer only; stored values keep full precision.
- Prefer small pure functions in `js/calc.js` for anything numeric, so the
  formulas in `docs/CALCULATIONS.md` can be read against the code line by line.

## Tone rules inside the app

- A missed day is labelled **"Missed"**. Neutral and factual. No shaming copy,
  no motivational slogans, no guilt. The user chose this deliberately: the data
  is only honest if logging a miss costs him nothing emotionally.
- Rest days (Fri/Sun) are labelled **"Rest day"** and are quiet — no buttons,
  no prompts. Rest is part of the plan, not a failure.
- Never add the fitness-band's burned calories to the food budget. See
  `docs/CALCULATIONS.md` § Why band calories are not spendable.
