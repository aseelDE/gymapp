# Data model

One `localStorage` key, one JSON document, accessed only through
`js/store.js`. Dates are `YYYY-MM-DD` local strings throughout.

**The installed app and Safari do not share this.** iOS gives a Home Screen
web app its own storage container, so data entered in Safari is invisible to
the installed app and the other way round. The installed app is the master
copy; move anything else across with Export and Import.

```
localStorage key:  gymapp.v1
```

## Document shape

```jsonc
{
  "schema": 5,
  "meta": {
    "createdAt": "2026-12-11",
    "lastBackupAt": null,
    "backupIntervalDays": 14,
    "lastPlateauAlertAt": null
  },

  "profile": {
    "age": 26,
    "sex": "male",
    "heightCm": 182,
    "startWeightKg": 97,
    "activityMultiplier": null,      // null = derive from 7-day step average
    "programStartDate": "2026-12-13" // scan day; first session Mon 2026-12-14
  },

  "schedule": {
    "gymDays": [6, 1, 2, 3, 4],      // JS getDay(): Sat, Mon, Tue, Wed, Thu
    "weekStartsOn": 6,               // Saturday
    "sessionTypes": ["Push", "Pull", "Legs", "Cardio", "Other"],
    "rotation": ["Push", "Pull", "Legs"],
    "history": [                     // never rewritten; see SPEC § Settings
      { "from": "2026-12-13", "gymDays": [6, 1, 2, 3, 4] }
    ]
  },

  "membership": {
    "paid": 1173,
    "currency": "SAR",
    "startDate": "2026-09-01",       // approximate, editable
    "endDate": "2027-09-01",
    "visitsBeforeApp": 5             // the week he attended in Sep 2026
  },

  "targets": {
    "kcal":    { "value": 2100, "auto": true },
    "protein": { "value": 190,  "auto": true },
    "fatFloor":{ "value": 80,   "auto": true },
    "steps":   { "value": 8000, "auto": false }
  },

  "goals": [
    {
      "id": "mid",
      "kind": "mid",
      "startDate": "2026-12-13",
      "targetDate": "2027-02-22",     // 15 Ramadan 1448
      "targetWeightKg": 92,
      "targetBodyFatPct": null,
      "status": "active",
      "phases": [
        { "from": "2027-02-08", "to": "2027-03-09",
          "label": "Ramadan", "rateMultiplier": 1.0 }
      ]
    },
    {
      "id": "long",
      "kind": "long",
      "startDate": "2026-12-13",
      "targetDate": null,             // solved, not set
      "targetWeightKg": null,         // derived from lean mass
      "targetBodyFatPct": 15,
      "status": "active",
      "phases": []
    }
  ],

  "attendance": [
    { "date": "2026-12-14", "status": "went", "reason": null }
    // status: "went" | "missed" | "rest"
    // reason: null | "tired" | "busy" | "travel" | "sick" | "sore"
    //              | "no motivation" | "gym closed" | free text
  ],

  "sessions": [
    {
      "id": "s_20261214_1",
      "date": "2026-12-14",
      "type": "Pull",
      "durationMin": 48,
      "energy": 3,                    // 1-5, recorded after the session
      "notes": "",
      "exercises": [
        {
          "name": "lat pulldown",
          "machine": "cable station",
          "sets": [ { "reps": 10, "weight": 45 },
                    { "reps": 10, "weight": 45 },
                    { "reps": 8,  "weight": 45 } ]
        }
      ],
      "cardio": [
        { "machine": "treadmill", "minutes": 22,
          "distance": 2.1, "level": 3, "kcal": 210 }
      ]
    }
  ],

  // schema 2. Every v1 field keeps its name, so a hand-entered scan stays
  // valid and the migration is additive. Everything is optional.
  "scans": [
    {
      "scanId": "2026-09-27T14:34:32",   // identity: the export's CreatedDate
      "date": "2026-09-27",
      "source": "boditrax-csv",          // or "manual"
      "weightKg": 94,
      "bodyFatPct": 28.4,                // derived: fat / weight
      "fatMassKg": 26.7,
      "muscleMassKg": 64,
      "leanMassKg": 67.3,                // the export's FatFreeMass
      "boneMassKg": 3.3,
      "waterMassKg": 47,
      "waterPct": 50.0,                  // derived: water / weight
      "visceralFat": 9,
      "bmr": 2033,                       // kcal, converted from bmrKj
      "bmrKj": 8506,                     // as exported
      "metabolicAge": 40,
      "bmi": 28.4,
      "segments": {
        "fat":    { "core": 17.6, "leftArm": 1.6, "rightArm": 1.4,
                    "leftLeg": 3.2, "rightLeg": 2.9 },
        "muscle": { "core": 32.9, "leftArm": 3.6, "rightArm": 3.8,
                    "leftLeg": 11.6, "rightLeg": 12.1 }
      },
      "water": { "intracellular": 27.2, "extracellular": 19.8 },
      "phaseAngle": { "leftArm": 6.1, "rightArm": 6.3,
                      "leftLeg": 5.7, "rightLeg": 6.0 },
      "scores": { "boditrax": 633, "legMuscle": 90 },
      "raw": { }                         // all 34 exported pairs, verbatim
    }
  ],

  // scanIds the user deleted. Every export still contains them, so without
  // this the next import would bring them back. See DECISIONS D39.
  "dismissedScans": [],

  "foods": [
    { "id": "f_chicken", "name": "Chicken breast", "unit": "g",
      "kcalPerUnit": 1.65, "proteinPerUnit": 0.31 },
    // schema 5: the vendor's menu. Per gram, from the menu's per-150 g rows.
    { "id": "hm_tandoori", "name": "Tandoori Chicken", "unit": "g",
      "group": "Healthy Meals",       // absent on everyday foods
      "section": "protein",           // protein | carb
      "kcalPerUnit": 1.913, "proteinPerUnit": 0.272,
      "carbsPerUnit": 0.008, "fatPerUnit": 0.087,   // optional on any food
      "check": null }                 // a note when the menu row looks wrong
  ],

  // schema 5. The box size and price used for boxes added from now on.
  "mealPlan": { "vendor": "Healthy Meals", "proteinG": 200, "carbG": 200,
                "boxPrice": 14.6, "currency": "SAR" },

  // schema 5. One record per box bought, never grouped in storage.
  "boxes": [
    { "id": "b_20261226_1", "boughtOn": "2026-12-26",
      "proteinId": "hm_tandoori", "carbId": "hm_brown",
      "proteinG": 200, "carbG": 200, // copied from mealPlan when bought
      "price": 14.6,                  // ditto: a price change never rewrites history
      "status": "stocked",            // stocked | eaten | discarded
      "mealId": null }                // the dinner it became, when eaten
  ],

  "meals": [
    {
      "id": "m_20261227_1",
      "date": "2026-12-27",
      "slot": "dinner",               // only dinner is written since schema 5
      "homeCooked": false,
      "note": "",
      "boxId": "b_20261226_1",        // absent when the dinner was not a box
      "portion": 1,                   // 1 | 0.75 | 0.5, box dinners only
      "items": [ { "foodId": "hm_tandoori", "qty": 200, "fromBox": true },
                 { "foodId": "hm_brown",    "qty": 200, "fromBox": true } ]
    }
  ],

  "days": [
    { "date": "2026-12-14", "steps": 7400, "bandKcal": 2650,
      "restingHr": 62, "sleepHours": 7.2 }
  ],

  "bodyweight": [
    { "date": "2026-12-14", "kg": 96.8 }
  ],

  "exerciseLibrary": [
    { "name": "lat pulldown", "group": "back", "kind": "upper",
      "repRange": [8, 12], "incrementKg": 2.5, "lastMachine": "cable station",
      "best": { "weight": 50, "e1rm": 63.3, "volume": 1350,
                "weightDate": "2027-01-10", "e1rmDate": "2027-01-10",
                "volumeDate": "2027-01-17" } }
    // grown automatically from free-text entry; `best` is a cache rebuilt
    // from sessions, never the source of truth
  ],

  "prefs": {
    "missedLabel": "Missed",
    "theme": "dark",
    "heroGoal": "mid",
    "showFood": true,                // schema 4 added it off; schema 5 turns it on
    "foodScope": "dinner"            // 'dinner' | 'full' — see CALCULATIONS § 13
  }
}
```

## Notes on the shape

**Why attendance is separate from sessions.** A visit can exist without a
workout log (D1), and a `missed` or `rest` day has no session at all. Deriving
attendance from the session list would make a one-tap visit impossible.

**Why `raw` is kept.** A Boditrax metric the app does not model yet is already
in storage when it is needed, instead of requiring a re-import. `MuscleScore`
(always 0) and `BmrScore` live only there.

**`prePlan` is not stored.** Whether a scan predates the program is derived from
`date < profile.programStartDate`, so moving the start date reclassifies the
history rather than leaving a stale flag behind. See DECISIONS D40.

**Why `bodyweight` is separate from `scans`.** Scans are biweekly and rich;
weight can be logged daily and is the input to the 7-day moving average.
A scan also writes a `bodyweight` entry for its own date.

**Why `schedule.history` exists.** Changing gym days must not re-score past
weeks (D12, SPEC § Settings). Adherence for a date uses the schedule entry in
force on that date.

**Why food quantities are per-unit multipliers.** `kcalPerUnit` is per gram for
`g` foods, so 200 g of chicken is `200 × 1.65 = 330 kcal`. Keeps one code path
for grams, millilitres, pieces and servings.

**Why eating a box writes an ordinary meal.** Every total that reads
`meals` counts a box dinner without knowing boxes exist, and a dinner that was
not a box looks the same. The box keeps `mealId`, the meal keeps `boxId`;
removing the meal returns the box to `stocked`. `fromBox` marks the two items a
portion change rescales, so an extra item added beside them is left alone.

**Why one record per box.** Eating, throwing away and counting all happen one
box at a time; a quantity field would need splitting on every one of them. The
screen groups boxes by protein + carb + size for display only.

**IDs** are string keys generated locally (`prefix_date_counter`). No UUID
dependency, and they stay readable when inspecting a backup by hand.

## Migrations

`schema` is an integer. `store.js` holds an ordered array of migration
functions; on load, any document with a lower `schema` is passed through each
newer migration in turn and saved back. A migration never deletes a field it
does not understand, so a backup taken on a newer version can still be read.

### Schema history

| → | Adds |
|---|---|
| 2 | segmental scans, `dismissedScans` |
| 3 | `prefs.heroGoal` |
| 4 | `prefs.showFood` (off) |
| 5 | menu foods with carbs/fat, `mealPlan`, `boxes`, `prefs.foodScope`; Food on |

The 4 → 5 migration adds a menu food only if its id is missing, so it never
overwrites a corrected row.

## Export format

The export is the whole document verbatim, pretty-printed, filename
`gymapp-backup-YYYY-MM-DD.json`. Import validates `schema` and the presence of
the top-level keys, runs migrations, and asks before replacing existing data.

## Added for the coaching features

**`exerciseLibrary`** backs three things at once: the autocomplete on the
free-text exercise and machine fields, the per-exercise rep range and weight
increment used by the overload engine, and the PR cache. `kind` (`upper` /
`lower` / `isolation`) sets the default increment; both it and `repRange` are
editable per exercise. Entries are created automatically the first time an
exercise name is typed, so the user never maintains a list.

**`best`** is a derived cache. It is rebuilt from `sessions` on import and
whenever a session is edited or deleted, so correcting a mistyped weight cannot
leave a phantom PR behind.

**`meta.lastPlateauAlertAt`** enforces the 14-day cooldown on plateau alerts
(`CALCULATIONS.md` § 11).

**Nothing stores the learned rate.** It is recomputed from `scans` on demand,
so there is no cached value to go stale or to disagree with the scan history.
