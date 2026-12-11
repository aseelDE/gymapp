# Data model

One `localStorage` key, one JSON document, accessed only through
`js/store.js`. Dates are `YYYY-MM-DD` local strings throughout.

```
localStorage key:  gymapp.v1
```

## Document shape

```jsonc
{
  "schema": 1,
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

  "scans": [
    {
      "date": "2026-12-13",
      "weightKg": null,
      "bodyFatPct": null,
      "fatMassKg": null,
      "muscleMassKg": null,
      "waterPct": null,
      "visceralFat": null,
      "bmr": null,
      "metabolicAge": null,
      "boneMassKg": null
    }
  ],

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
    "theme": "dark"
  }
}
```

## Notes on the shape

**Why attendance is separate from sessions.** A visit can exist without a
workout log (D1), and a `missed` or `rest` day has no session at all. Deriving
attendance from the session list would make a one-tap visit impossible.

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
