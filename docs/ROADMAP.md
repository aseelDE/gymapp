# Build order

The user chose to build all seven screens in one pass (D22), before the first
scan on **Sunday 13 Dec 2026**. This is the order to build them in, so that
each stage is testable on its own.

## Stage 0 — shell and storage
- `index.html`, `css/`, `js/` skeleton; `manifest.json`; `sw.js` with
  `CACHE_VERSION` and a precache list; icons.
- `js/store.js`: load, save, seed defaults, schema version, migrations.
- `js/calc.js`: dates, week boundaries (Sat→Fri), rounding helpers.
- Tab bar, collapsing header, glass card, bottom sheet, empty state.

## Stage 1 — Today and attendance
- Three day variants (gym / rest / missed-recovery row).
- One-tap `I WENT`, `I didn't go` + reason sheet, undo.
- Streaks, week counter, membership tiles, scan-due and backup-due cards.

## Stage 2 — Workout
- Session editor, type selector, PPL rotation hint.
- Free-text exercise + machine with autocomplete from history.
- Sets, `+ set` duplication, `last time` line.
- `Repeat last <type>`; seeded templates; cardio block.
- Progressive overload engine: per-exercise target line, stall detection.
- PR detection on save.

## Stage 3 — Body: scans and goals
- Scan form in Boditrax field order; history table with per-field deltas.
- Lean mass, goal weight from body-fat target, verdict bands.
- Projection, phases, reachable-date solver.
- Recalculation of BMR / TDEE / targets on every scan save.
- Adaptive rate: weighted regression over scan history, shrinkage to the
  prior, named rate source, confidence band at >=4 scans.
- Plateau detector with its four preconditions and 14-day cooldown.

## Stage 4 — Food
- Day view, four slots, header totals and bars.
- Food library with seeded items; add-item sheet with search; new-food inline.
- Cooked-at-home toggle; daily row for steps, band kcal, resting HR, sleep.

## Stage 5 — Progress
- Headline fat/muscle/scale line.
- Attendance calendar with day editing.
- Weight trend (EWMA), fat vs muscle, sessions per week, cardio, strength + PRs,
  adherence by weekday, steps, membership, metabolism panel.
- Tooltips and `Show data` tables.

## Stage 6 — Settings and data safety
- Profile, schedule (with `schedule.history` preservation), membership,
  targets with per-field auto/manual, food library CRUD.
- Export, import, reset; backup reminder.

## Stage 7 — Ship
- Lighthouse / offline test: load, then airplane mode, then relaunch.
- Create the GitHub repo, push, enable Pages from `main` / root.
- Install on the iPhone from Safari, confirm it opens offline.
- Confirm `CACHE_VERSION` bumping works by shipping a trivial change.

## Stage 8 — Boditrax import and the body map  *(done 12 Dec 2026)*
- `js/boditrax.js`: full-account CSV parser, privacy filter, validation.
- Schema v2: segmental fat and muscle, ICW/ECW, phase angle, scores, `raw`.
- Upsert on `scanId`, with `dismissedScans` so a delete survives re-import.
- Pre-plan scans excluded from rate learning (D40); long goal pinned at 79.2 kg.
- `js/bodymap.js`: anatomical silhouette on a calibrated scale (D42).

## Known follow-ups, deliberately not in v1
- Validate the water teal for colour-blind separation on `#191919`.
- "Before the program" divider on the Progress fat/muscle chart.
- Segmental trend charts, once there are program scans to trend.
- Notifications and reminders — impossible offline (D19).
- Sync between phone and laptop — out of scope; one device is the master.
- Barcode scanning — needs a network database.
- Arabic interface (D21).
