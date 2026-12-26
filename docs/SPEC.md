# Product spec

Seven screens. Five bottom tabs — **Today · Workout · Food · Body · Progress** —
with Settings as a gear icon in the top-right of the header. The app always
opens on Today; it never restores the last tab.

---

## 1. Today

The only screen he is required to visit. Three variants, chosen from the date.

### Gym day (Sat / Mon / Tue / Wed / Thu)

Top to bottom:

1. **Header** — "Mon 14 Dec", gear icon. Collapsing large title.
2. **Hero** — **fat mass** from the latest scan: `26.7 kg`, under it the change
   in fat and muscle since the first scan, then a composition strip showing fat
   as a share of bodyweight with a notch at the goal, then scale weight,
   muscle mass and visceral rating, then a scan-due badge. Before the first
   scan it falls back to scale weight and says plainly that fat and muscle are
   unknown. Superseded the goal countdown and its arc — see D5 and D48.
3. **Two action buttons** — `I WENT` (primary, filled) and `I didn't go`
   (secondary). Tapping either logs the day instantly and the buttons collapse
   into a confirmation row with an undo affordance.
   - `I WENT` → attendance `went`. Visit counted. Nothing further required.
   - `I didn't go` → attendance `missed`, then a bottom sheet of optional
     reason chips; dismissing it still records the miss.
4. **Next up card** — the next session type in the PPL rotation, with its
   exercise list previewed, and a `Log workout` button opening the Workout tab
   pre-loaded with that template.
5. **Stat tiles** (2×2) — this week `3/5` · streak · cost per visit · membership
   days remaining.
6. **Scan due card** — appears when the last scan is ≥14 days old, or on the
   first run. Taps through to the scan form.
7. **Backup due card** — appears when the last export is ≥14 days old.

After a visit is logged the hero stays, the buttons become a logged state, and
the card order does not shift (no layout jump).

### Rest day (Fri / Sun)

Header, hero, and the stat tiles. In place of the action buttons: a quiet
`Rest day` label. No prompts. A small `Log a session anyway` text link exists
for unplanned sessions, deliberately understated.

### Missed-day recovery

If yesterday was a gym day and was never logged, Today shows one dismissible
row at the top: `Yesterday wasn't logged — went / missed?` Two taps close it.
This is the only backfill prompt; the app never asks about older days, which
are edited from the Progress calendar instead.

---

## 2. Workout

A session belongs to a date and has a **type**: Push · Pull · Legs · Cardio ·
Other (list editable in Settings).

### Session editor

- **Type selector** at the top, pre-selected to the next type in the rotation.
- **`Repeat last Push`** button — loads every exercise and machine from the
  most recent session of that type, with last time's weights pre-filled, so
  logging becomes editing numbers. The highest-value feature in this screen.
- **Exercise rows**, each with:
  - `name` — free text, autocompleting from his own history
  - `machine` — free text, optional, also autocompleting ("Hammer Strength #4",
    "cable station", "dumbbells", or blank)
  - **sets** — reps × weight, added with a `+ set` button that duplicates the
    previous set's values as its starting point
  - **last time** line beside the inputs: `last: 45 kg × 10, 10, 8`
- **Cardio block** — machine, minutes, and optional distance, level/incline and
  calories. Separate from the exercise list.
- **Footer** — duration in minutes, energy rating 1–5, free-text notes.

Saving a session also sets that date's attendance to `went` if it is not
already. Sessions are editable and deletable afterwards.

### Seeded templates

| Day | Exercises |
|---|---|
| **Push** | chest press · incline press · cable fly · triceps pushdown · overhead triceps extension |
| **Pull** | lat pulldown · seated row · chest-supported row · face pull · biceps curl |
| **Legs** | leg press · leg extension · leg curl · shoulder press · lateral raise |

Shoulders sit on Legs by the user's choice (D13). Optional extras available in
the picker: calf raise, plank, hanging leg raise.

---

## 3. Food

**Dinner only** (D63). Lunch is eaten at work and cannot be measured, so it is
not tracked at all, and neither are breakfast or snacks. Day-scoped, defaulting
to today, with a date strip to move between days.

### Dinner

- **Not logged yet** — every box in the fridge is listed, one row per protein +
  carb combination with a `×2` count where there is more than one, each showing
  kcal and protein. **One tap on a row logs it as tonight's dinner** and shows a
  toast with Undo. No sheet, no form, no confirmation. The oldest box of that
  combination is the one used.
- **Logged** — the box's name, a four-cell readout (kcal · protein · carbs ·
  fat), portion chips **All of it · ¾ · ½** that rescale the two box items, the
  items themselves with editable grams, and `+ food` for anything eaten with it.
  `Undo` removes the dinner and puts the box back in the fridge.
- **Something else** — a dinner that was not a box (eating out, cooked at home)
  goes through the library search sheet as before; `New food` adds to the
  library inline.
- **No daily total.** Dinner alone is not a day's intake, so the screen never
  sets it against the calorie target (D65). One quiet line at the foot says so.

### This week — the Saturday shop

Boxes are bought on Saturday for Sunday to Thursday; some weeks fewer (four in
the week of 26 Dec 2026, travelling Thursday).

- Four cells for the Saturday → Friday week the date falls in: **bought ·
  eaten · in fridge · SAR spent**. *In fridge* counts every box not yet eaten,
  whichever week it was bought in, because a leftover is still there.
- The stock list, one row per combination, with a trash button that asks one
  thing: **Thrown away** (still counted in spending) or **Added by mistake**
  (removed, not counted).
- **Add boxes** opens a sheet: protein chips, carb chips (the vendor's menu),
  a box-count stepper, the purchase date (today by default), and a live line —
  `607 kcal · 61 g protein a box · 2 × SAR 14.60 = 29.20 SAR`. The sheet stays
  open after each add so several combinations take one visit; `Done` closes it.

### Food library

Name, unit (g / ml / piece), and kcal, protein, carbs and fat per unit (carbs
and fat optional). Seeded with the **Healthy Meals** menu — 10 proteins and 10
carbs from `docs/healthy_meals_nutrition_ar_en.xlsx` — plus ~19 staples. Edited
in **Settings › Foods**, which groups the menu into Proteins and Carbs, holds
the box sizes and price, and opens any food for editing on tap. Menu items are
edited per 150 g, the basis the menu prints.

A menu row whose numbers look wrong carries an ember **check** badge and a line
saying why (D64): either a note written at import, or its macros adding up to
more than 10 % away from its calories. Saving the food clears the note.

Offline means there is no barcode scanner and no nutrition database. The
library *is* the database.

### Daily log

Also on this screen, one compact row: **steps**, **band calories**, and
optional **resting HR** and **sleep hours**, entered from the Xiaomi band.
Blank fields never appear in charts. Steps target 8,000/day.

---

## 4. Body

Two sections on one screen: the scan history and the goal.

### Scans

**Import is the normal path.** Export the account from the Boditrax app and
pick the file exactly as it downloads — no trimming, no converting. A preview
names how many scans the file holds, how many are already stored and how many
are new; confirming imports only the new ones. Re-importing the same file
changes nothing, so the fortnightly ritual is export, pick, confirm.

A `+ New scan` button still opens a form whose fields are in **Boditrax readout
order**, for a scan taken elsewhere or when an export fails:
date · weight · body fat % · fat mass · muscle mass · total body water % ·
visceral fat · BMR · metabolic age · bone mass. Every field is optional.
BMI is deliberately absent from the form: it is computed from the weight you
enter and the stored height, so there is nothing to type.

**Also measured.** Under a rule at the foot of the latest-scan card sit the
figures the scan carries that no target depends on: BMI, fat-free mass, the
Boditrax score, the leg-muscle score, and phase angle (the four-limb average,
with the per-limb values beneath it). They are grouped apart so the separation
between what the app acts on and what it merely reports stays visible. BMI's
delta is grey; the rest colour by whether the move is the welcome one.

### The fat-mass sheet

Tapping the headline opens it. The same number, the silhouette filled to the
fat share of bodyweight, and the five regions beneath it in kilograms — they
sum to the headline. A region the scan did not measure reads **not measured**.
A scan carrying no segments says so rather than showing an empty list.

The only action is **Import a scan**, which closes the sheet and opens the file
picker. The headline itself is a readout with a chevron, not a button that
looks like one.

### Body map

Below the latest scan, when a scan carries segmental data. An anatomical
silhouette against a calibrated 0–100 scale, each region tagged with its value
at its own waterline. **Fat / Muscle / Water** switch in place; the body never
re-navigates, so scans stay comparable.

Three modes, for fat and muscle:

- **Kilograms** — fill is each region's mass against the largest region.
- **Share** — fill is that region's fat as a proportion of its own fat plus
  muscle, so an arm and a leg compare fairly. The default.
- **Change** — a pale line marks the previous scan's level.

Tapping a region or its row isolates it and moves the hero number to it. A
stepper moves between scans. Water has no modes: no per-limb water is measured,
so the body is tinted and the intracellular/extracellular split is a stacked
bar. Left and right are the user's, not the screen's.

Below it: the scan history as a table, each row editable, with the delta from
the previous scan shown per field.

Saving a scan recalculates everything downstream — BMR, TDEE, calorie and
protein targets, the long-goal weight, and both projections.

**Cadence**: 14 days. The next due date is shown here and on Today.

### Goal

- **Mid goal** — target weight and date. Seeded 92 kg / 22 Feb 2027.
- **Long goal** — target body fat %. Seeded 15%, with the implied weight
  computed from the latest scan's lean mass and relabelled whenever lean mass
  changes.
- **Verdict** — the rate the goal implies, as % bodyweight per week, with a
  band: comfortable / solid / aggressive / not reachable.
- **When a goal is not reachable by its date**, the screen says so plainly and
  gives two honest numbers: what he *will* weigh on that date at his proven
  rate, and the date the original target becomes comfortably reachable.
- **Phases** — date ranges with a rate multiplier, for blocks expected to run
  slower or faster. Ramadan (8 Feb – 9 Mar 2027) is seeded at 1.0 (D9).
- **Goal history** — completed goals are kept, not overwritten.

---

## 5. Progress

One long scrolling page. Everything visible, nothing hidden behind a picker.

1. **Headline** — the single most motivating line available, computed between
   the first and latest scan: `Since 13 Dec: −4.2 kg fat · +0.8 kg muscle ·
   −3.4 kg scale`.
2. **Attendance calendar** — month grid, navigable. Solid blue = went (shaded
   by session volume), red ring = missed, grey = rest, hollow = planned but
   never logged. Tapping a day opens it for editing.
3. **Weight trend** — 7-day moving average line against the goal corridor, with
   raw daily weights as faint dots. Raw daily weight is never the headline:
   day-to-day swings of 1–2 kg are water and food.
4. **Fat mass vs muscle mass** — two lines from the scan history. The chart
   that tells the real story.
5. **Sessions per week** — bars, last 12 weeks, against the 5/week target.
6. **Cardio minutes per week** — bars, separate from lifting.
7. **Strength** — a line per exercise (top-set weight and estimated 1RM), with
   an exercise picker, plus a **PR table**: best weight, best estimated 1RM,
   best session volume, and the date of each.
8. **Adherence** — percentage on planned days only, plus a **by-weekday
   breakdown** that exposes which day he actually fails on.
9. **Steps** — bars, last 14 days, against the 8,000 target.
10. **Membership** — amount paid, days used, days remaining, visits, and cost
    per visit, with the projection of where cost per visit lands if he keeps
    his current pace.
11. **Metabolism** — the three estimates side by side (formula BMR, scan BMR,
    measured TDEE) with a note on which one the app is currently using. Appears
    only once there is enough data to be real.

Every chart has a hover/tap tooltip and a `Show data` toggle revealing the
underlying table.

---

## 6. Settings

- **Profile** — age, sex, height, current weight, activity multiplier
  (auto from steps, overridable). All editable; seeded from the real values.
- **Schedule** — gym weekdays as toggles, session types, start date.
  Changing the schedule does **not** re-score past weeks: history stays judged
  against the schedule in force at the time, or the stats become worthless.
- **Membership** — amount paid, currency, start and end dates.
- **Targets** — calories, protein, fat floor, steps. Auto-calculated by default,
  with a manual override switch per field.
- **Food library** — full CRUD.
- **Data** — export backup (JSON download), import backup, and reset. Export
  reminder interval.
- **About** — app version, cache version, last backup date.

---

## Cross-cutting behaviour

- **Undo** — every destructive or instant action (logging a visit, deleting a
  set) offers a brief undo rather than a confirmation dialog.
- **Empty states** are designed, not blank: each explains what will appear and
  what to do first.
- **Validation** is forgiving. A blank field is never an error; an impossible
  value (negative weight, 400 reps) is flagged inline without blocking.
- **No modal that cannot be dismissed**, and no dialog that blocks the app.

---

## 8. Coaching cards

Two pieces of active guidance, added after the main plan. Both are advisory and
dismissible; neither ever blocks a flow.

### Overload suggestions — on the Workout screen

Each exercise row carries a target line computed from the last session of that
exercise: `today: 47.5 kg × 8`, with last session's actual numbers beneath it.
Tapping it fills the first set. Always editable — if he lifts something else,
the app records what he did and recalculates from there.

A stall (three sessions at the same weight without progress) is called out once
with a suggestion to drop 10% and build back. See `CALCULATIONS.md` § 10.

### Plateau alert — on Body and Progress

Appears only when the trend weight has been flat for 14 days *and* food was
genuinely logged and on target, with a 14-day cooldown between alerts. Offers a
150 kcal cut or a planned diet break.

When weight is flat but food logging was patchy, the card says that instead and
asks for a complete week before changing anything — the distinction between a
diet that stopped working and one that stopped being followed is the whole
point of the feature. See `CALCULATIONS.md` § 11.

### Rate source, always visible

Wherever a projection appears, the rate behind it is named: *"your measured
rate: 0.62 kg/week, from 5 scans"* or *"estimated rate: 0.70 kg/week — 2 more
scans until this is measured."* Projections carry a confidence band once there
are four or more scans.

### Which goal the strip marks

**Settings › Today screen › Goal marked on the strip**, mid or long, default
mid. The notch always sits at a body-fat percentage, since that is what the
strip measures:

- the **long** goal is already a percentage — `goal 15.0% · 79.2 kg`
- the **mid** goal is a weight, so its percentage is the fat left at that
  weight once lean mass is subtracted — `goal 26.8% · 92.0 kg by 22 Feb`

A mid goal's percentage therefore moves as lean mass does, which is correct:
92 kg is a different body depending on what it is made of. Both goals are
edited on the Body tab; Settings only chooses which one is marked.

### Hiding a screen

**Settings › Screens › Food tab** switches the Food screen off and on. It was
off by default (D55) and is on since dinner tracking began (D63). A hidden tab is absent from the tab bar, which regrids to
the remaining four, and cannot be navigated to — `go('food')` lands on Today.
Nothing is deleted: meals, the food library and the calorie and protein targets
all carry on, and turning it back on restores the screen with its history.

## Today (from D57)

**The tab bar is unchanged.** Today is one of its screens. Top to bottom: the
unlogged-yesterday prompt when there is one, then the log, then the tile grid,
then any nudge.

- **The log** is a 124px button reading `I went`, with the session type under
  it, and a row of `I didn't go` / `Log sets` beneath. On a rest day it is the
  quiet rest card instead; once logged it collapses to a row with Undo.
- **The tiles** are two across: Weight (against the last scan), To go, This
  week, Next scan, Last PR, Per visit. Each opens the panel that owns it.

Each tile opens the tab that owns it, so the grid is a second way into the same
screens the tab bar already reaches.

### Logging a set (from D59)

Each exercise is a card: name, what was lifted last time, two steppers for
weight and reps, the sets so far as chips, `+ set`, and the overload
suggestion. Tapping a chip removes that set and offers an Undo. The steppers
start from the last set of this exercise, or from the suggestion, or from
20 kg × 8 — and what they hold is not saved until `+ set` is pressed.

### Progress order

Fat and muscle (pre-programme scans dashed) · Attendance, five weeks of gym
days · Strength and records · then the month calendar, weight trend, visits,
cardio, adherence, steps, membership and metabolism as before.
