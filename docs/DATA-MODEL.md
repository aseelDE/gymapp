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
  "schema": 3,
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
      "kcalPerUnit": 1.65, "proteinPerUnit": 0.31 }
  ],

  "meals": [
    {
      "id": "m_20261214_lunch",
      "date": "2026-12-14",
      "slot": "lunch",                // breakfast | lunch | dinner | snack
      "homeCooked": true,
      "note": "",
      "items": [ { "foodId": "f_chicken", "qty": 200 } ]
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
    "showFood": false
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

**IDs** are string keys generated locally (`prefix_date_counter`). No UUID
dependency, and they stay readable when inspecting a backup by hand.

## Migrations

`schema` is an integer. `store.js` holds an ordered array of migration
functions; on load, any document with a lower `schema` is passed through each
newer migration in turn and saved back. A migration never deletes a field it
does not understand, so a backup taken on a newer version can still be read.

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
