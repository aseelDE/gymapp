# Calculations

Every formula the app uses, with the user's real numbers worked through so the
implementation can be checked against arithmetic rather than intent. All of
this belongs in `js/calc.js` as small pure functions.

Reference profile: **male, 26, 182 cm, 97 kg** (as of 2026-12-11, to be
confirmed by the first scan on 2026-12-13).

---

## 1. Energy

### BMR — Mifflin-St Jeor

```
male:    BMR = 10·weightKg + 6.25·heightCm − 5·age + 5
female:  BMR = 10·weightKg + 6.25·heightCm − 5·age − 161
```

```
97 kg, 182 cm, 26 y → 970 + 1137.5 − 130 + 5 = 1,982 kcal
```

**A measured BMR from a Boditrax scan always overrides this.** The formula is
only the pre-scan fallback. The app displays which source is in use.

### Activity multiplier — from the 7-day step average

Derived, not guessed. `profile.activityMultiplier = null` means derive.

| 7-day avg steps | multiplier | TDEE at BMR 1,982 |
|---|---|---|
| < 5,000 | 1.35 | 2,676 |
| 5,000–7,999 | 1.45 | 2,874 |
| 8,000–11,999 | 1.55 | 3,072 |
| ≥ 12,000 | 1.65 | 3,270 |

With fewer than 7 days of step data, default to **1.45**. The spread across
this table is ~600 kcal, which is why it is measured rather than assumed.

### TDEE

```
TDEE = BMR × activityMultiplier
     = 1,982 × 1.45 = 2,874 kcal
```

### Deficit and the calorie target

1 kg of body fat ≈ **7,700 kcal**.

```
dailyDeficit = fatRateKgPerWeek × 7700 ÷ 7
kcalTarget   = TDEE − dailyDeficit
```

```
0.7 kg/week → 770 kcal/day → 2,874 − 770 = 2,104 → displayed as 2,100
```

**Floor.** `kcalTarget` may never fall below `max(BMR, 1500)`. Eating under
your own basal rate is where muscle loss, fatigue and rebound come from. For
this user the floor is `max(1982, 1500) = 1,982 kcal`, and the 2,100 target
clears it. A goal whose required deficit would push intake below the floor is
reported as **not reachable** rather than silently prescribed.

### Macros

```
proteinG = 2.0 × weightKg          → 194 → displayed as 190 g
fatFloorG = 0.8 × weightKg         → 78  → displayed as 80 g
carbG    = (kcalTarget − 4·proteinG − 9·fatFloorG) ÷ 4
         = (2100 − 760 − 720) ÷ 4  → 155 g
```

Protein at 2.0 g/kg is deliberately at the high end: in a deficit it is what
protects muscle mass, which is the whole point of tracking fat and muscle
separately.

### Why band calories are not spendable

The Xiaomi band's burned-calorie figure is logged as a **trend only** and is
never added to the food budget. Two independent reasons:

1. Wrist trackers overestimate energy burn, commonly by 20–40%.
2. `TDEE` already includes his training and daily movement. Adding the band's
   number on top counts the same activity twice.

Eating back band calories is the most common reason a correct-looking deficit
produces no fat loss. The app does not offer the option.

---

## 2. Body composition

### Lean mass

```
leanMassKg = weightKg − fatMassKg                       (from a scan)
           = weightKg × (1 − bodyFatPct/100)            (if fatMass absent)
```

### Pre-scan body-fat estimate — Deurenberg

Used only until the first scan exists.

```
BMI   = weightKg ÷ (heightM)²        = 97 ÷ 1.82² = 29.3
BF%   = 1.20·BMI + 0.23·age − 10.8·(sex: male 1, female 0) − 5.4
      = 35.2 + 6.0 − 10.8 − 5.4 = 25.0 %
lean  = 97 × 0.750 = 72.8 kg
```

### BMI shown beside a scan

The same formula, but applied to that scan's weight rather than today's:

```
bmiOf(kg) = kg ÷ (heightCm/100)²       = 94.0 ÷ 1.82² = 28.4
```

It is derived every time it is displayed and never read back from the scan,
so it can never disagree with the weight printed beside it. The export's own
`BodyMassIndex` is parsed only as a cross-check that the stored height is
right — all five scans agreed with 182 cm. BMI drives nothing: no target, no
projection, no goal.

### Goal weight from a body-fat target

This is the answer to "what is my perfect weight" — it uses lean mass, not
height.

```
goalWeightKg = leanMassKg ÷ (1 − targetBodyFatPct/100)
```

```
lean 72.8 kg at 15 % → 72.8 ÷ 0.85 = 85.7 kg
lean 69.8 kg at 15 % → 82.1 kg          (if true BF% is nearer 28)
```

That band was provisional. **The first real scan pins it at 79.2 kg**:
measured fat-free mass is 67.3 kg, and 67.3 ÷ 0.85 = 79.2. The figure is
recalculated at every scan as lean mass moves — to land at 85 kg at 15 % would
take 72.2 kg of lean mass, about +5 kg from here, which is a muscle-building
problem and not a weight-loss one. For context, BMI's "healthy"
band for 182 cm is 61–82.5 kg; only its top edge is meaningful for someone
lifting, which is why the app does not use BMI for goals.

### Muscle-gain model

An estimate, always labelled as one. Untrained male, first year, eating in a
deficit:

```
weeks 1–12   : +0.12 kg/week
weeks 13–24  : +0.06 kg/week
weeks 25+    : +0.03 kg/week
```

Derived from ~1% of bodyweight per month for a beginner, roughly halved by the
deficit. Over the 10 weeks to 22 Feb this is **+1.0 to +1.5 kg** — real, but
invisible on the scale, which is the single most important thing for the user
to understand and the reason fat and muscle are charted separately.

### Net scale rate

```
netScaleRate = (fatRate × phaseMultiplier) − muscleRate
             = 0.70 − 0.12 = 0.58 kg/week
```

The scale always moves slower than the fat loss. This is the app working
correctly, not stalling.

---

## 3. Goals and projections

### Proven rate

The default `fatRate` is **0.70 kg/week**, taken from the user's own Mar 2026
result (98 → 93 kg with ~6 kg of fat lost in two months) rather than from a
formula. Personal history beats any population model. On a 97 kg bodyweight
that is **0.72 %/week**.

### Verdict bands — required fat-loss rate as % of bodyweight per week

| Rate | Verdict |
|---|---|
| ≤ 0.5 % | comfortable |
| 0.5 – 1.0 % | solid |
| 1.0 – 1.5 % | aggressive — muscle loss likely |
| > 1.5 %, or target kcal below the floor | **not reachable** |

### Mid-goal check — 92 kg by 2027-02-22

```
days        = 2026-12-13 → 2027-02-22 = 71 days = 10.1 weeks
scale delta = 97 − 92 = 5.0 kg
netRate     = 5.0 ÷ 10.1 = 0.49 kg/week
fatRate     = 0.49 + 0.12 = 0.61 kg/week = 0.63 %/week
verdict     = solid, with margin
```

### Forward projection at the proven rate

```
10.1 weeks × 0.70 kg fat      = −7.1 kg fat
10.1 weeks × 0.12 kg muscle   = +1.2 kg muscle
projected weight 2027-02-22   = 97 − 7.1 + 1.2 ≈ 91.1 kg
```

So 92 kg is reached around **mid-February**, ahead of the date. Ramadan 1448
begins 2027-02-08 and is seeded at `rateMultiplier: 1.0` — the user trains at
night after iftar, so it is a normal block (D9).

### Reachable-date solver

Used when a target cannot be met by its date, and to answer "when *can* I hit
this?".

```
w ← current weight
for week = 1 … 104:
    m ← phase multiplier covering that week (default 1.0)
    w ← w − (fatRate × m) + muscleRate(week)
    if w ≤ targetWeight: return the date of that week
return "not reachable within 2 years"
```

Long goal worked through: target ~85.7 kg, net 0.58 kg/week →
`11.3 ÷ 0.58 ≈ 19.5 weeks` → **late April 2027**; at a 83 kg target, ~24 weeks
→ **mid-June 2027**. Both inside the membership, which ends 2027-09-01.

### TDEE drifts down as weight drops

Roughly 10 kcal of BMR per kg lost. At 92 kg the formula BMR is ~1,932 and TDEE
~2,801, so the same intake produces a smaller deficit. **Targets are therefore
recalculated at every scan**, never set once.

---

## 4. Measured TDEE — the best number in the app

Once there is real data, stop estimating metabolism and measure it:

```
measuredTDEE = averageKcalEaten + (fatMassLostKg × 7700 ÷ days)
```

```
avg 2,100 kcal, 0.6 kg fat lost in 7 days
→ 2,100 + (0.6 × 7700 ÷ 7) = 2,100 + 660 = 2,760 kcal
```

The formula guessed 2,874; the truth is 2,760. Every target then recalculates
off the measured figure.

**Preconditions** — show nothing until all are met:

- `prefs.foodScope` is `'full'`. While only dinner is logged it is `'dinner'`
  and this section is switched off entirely (§ 13, D65)
- ≥ 14 days since the comparison scan
- food logged on ≥ 80 % of those days
- ≥ 2 scans with a `fatMassKg` value

If fat mass is unavailable, fall back to scale-weight change at 7,000 kcal/kg
(mixed tissue) and label the result as less accurate.

Progress shows all three side by side — formula BMR, scan BMR, measured TDEE —
and states which one is driving the targets.

---

## 5. Attendance metrics

The week runs **Saturday → Friday**. Planned days come from the schedule entry
in force on the date in question, never the current one.

```
isPlanned(date)   = date.getDay() ∈ scheduleInForce(date).gymDays
isPast(date)      = date < today
```

**Gym streak** — consecutive *planned* days, most recent first, with status
`went`. Rest days are skipped without breaking it. A `missed` breaks it. A
planned past day with no record also breaks it. Today breaks nothing until the
day is over.

**Log streak** — consecutive calendar days carrying any record at all
(attendance, session, meal, daily row or bodyweight). Easier to keep than the
gym streak by design: it keeps the data free of holes.

**Week counter** — `went` days within the current Sat→Fri week, against the
number of planned days in that week (`3/5`).

**Adherence**

```
adherence = went ÷ (went + missed + unloggedPastPlannedDays)
```

Rest days never enter the denominator, so resting never counts against him.

**By-weekday adherence** — the same calculation grouped by `getDay()`. This is
the number that exposes a schedule bug: a weekday that is consistently red
should be moved, not willed into working.

---

## 6. Workout metrics

```
setVolume       = reps × weight
exerciseVolume  = Σ setVolume
sessionVolume   = Σ exerciseVolume
e1RM (Epley)    = weight × (1 + reps ÷ 30)
topSet          = the set with the highest weight (ties → more reps)
```

Per exercise, the PR table holds: best weight, best e1RM, best single-session
volume, and the date of each.

### PPL rotation — which day is next

```
lastType = type of the most recent session whose type ∈ rotation
           (Cardio and Other are skipped, not counted)
next     = rotation[(rotation.indexOf(lastType) + 1) % rotation.length]
no history → rotation[0]  → "Push"
```

With five gym days and a three-day rotation the cycle deliberately drifts, so
each group is trained ~1.7×/week.

---

## 7. Weight trend

Raw daily weight is never the headline — day-to-day swings of 1–2 kg are water
and food, and reacting to them is how people abandon a working plan.

```
trend(date) = mean of bodyweight entries in [date − 6, date]
              shown only where ≥ 3 entries exist in the window
```

The chart draws the trend line solid, raw weights as faint dots, and the goal
corridor as a band between the 0.5 %/week and 1.0 %/week paths from the goal's
start weight.

---

## 8. Membership

```
daysTotal     = endDate − startDate                    = 365
daysUsed      = today − startDate                      = 103  (at 2026-12-11)
daysLeft      = endDate − today                        = 262
visits        = count(attendance.status = "went") + visitsBeforeApp
costPerVisit  = paid ÷ visits                          = 1173 ÷ 5 = 235 SAR
projected     = paid ÷ (visits + daysLeft/7 × plannedDaysPerWeek)
              = 1173 ÷ (5 + 37.4 × 5) ≈ 6 SAR
```

The projection is the motivating half: the same 1,173 SAR costs 235 per visit
or 6 per visit, and the only variable is attendance.

---

## 9. Adaptive rate learning

The 0.7 kg/week figure is a prior, not a constant. Once scans exist the app
learns the user's real rate from his own fat-mass history.

**Scans taken before the program do not count.** The five imported scans all
predate `programStartDate` and describe a period the user was not following
this plan — 0.15–0.19 kg of fat per week against the 0.70 prior. They stay in
the charts and still pin lean mass, but they are filtered out of the regression
and out of `n` until two scans exist on or after the start date, so the app
never presents the old regime as a measurement of the new one. See DECISIONS
D40.

### Weighted least-squares slope

Fit a line through `(dayIndex, fatMassKg)` across all scans, weighting recent
scans more heavily so a change in behaviour is picked up rather than averaged
away:

```
wᵢ = 0.5 ^ (ageInDaysᵢ / 42)        // half-life of 6 weeks
slope = Σwᵢ(xᵢ−x̄_w)(yᵢ−ȳ_w) ÷ Σwᵢ(xᵢ−x̄_w)²
observedRate = −slope × 7           // kg of fat per week, positive = losing
```

### Shrinkage toward the prior

With two or three scans the slope is noisy, so blend it toward 0.7 and let the
user's own data take over as scans accumulate:

```
n = number of scans with a fatMassKg value
k = 2                                      // prior counts as 2 observations
rate = (n · observedRate + k · 0.70) ÷ (n + k)
```

| scans | weight on his own data |
|---|---|
| 2 | 50 % |
| 4 | 67 % |
| 6 | 75 % |
| 10 | 83 % |

With fewer than 3 scans, use the prior alone. The UI always names the source:
*"your measured rate: 0.62 kg/week, from 5 scans"* versus *"estimated rate:
0.70 kg/week — 2 more scans until this is measured."*

Clamp to a sane band (0.1–1.5 kg/week) so one mis-typed scan cannot produce an
absurd projection, and ignore scans less than 7 days apart for slope purposes.

The same approach applies to TDEE: the measured figure from § 4 is blended with
the formula estimate under the same shrinkage rule.

### Projection confidence

The residuals of the fit give an honest error bar:

```
se = √( Σwᵢ·residualᵢ² ÷ (Σwᵢ · (n−2)) )
projected ± 1.96 · se · √(weeksAhead)
```

Reported as `91.1 ± 0.9 kg`. The band narrows as scans accumulate. Shown only
with ≥ 4 scans; before that the projection is given as a single number labelled
as an estimate.

---

## 10. Progressive overload engine

Double progression: reps first, then weight. For each exercise, read the most
recent session containing it and emit a target for today.

```
repRange:  upper body 8–12,  lower body 8–15,  isolation 10–15
           (per-exercise override stored on the exercise)
increment: upper body / isolation  +2.5 kg
           lower body / machines   +5 kg
```

```
lastTopSets = sets of the last session for this exercise

if every working set reached the top of the rep range
    → suggest weight + increment, reps back to the bottom of the range
else if any set fell below the bottom of the range
    → suggest the same weight, "hold here"
    → if this is the third session in a row at the same weight
        → suggest dropping 10 % and building back (a stall, not a plateau)
else
    → suggest the same weight, reps + 1
```

Displayed beside each exercise as `today: 47.5 kg × 8` with the previous
session's numbers underneath, and always overridable — it is a suggestion, not
a prescription. For a brand-new exercise with no history the app asks for a
first working set and suggests nothing.

Rationale: beginners stall mainly because they repeat the same weight by
default. Making the next step explicit is the cheapest performance gain
available in the whole app.

---

## 11. Plateau detection

A plateau is only meaningful if intake was actually controlled, so all four
preconditions must hold:

```
1. ≥ 14 days since the last plateau alert (no nagging)
2. ≥ 10 of the last 14 days have food logged
3. average logged intake within ±15 % of the calorie target
4. |trendWeight(today) − trendWeight(today − 14)| < 0.4 kg
   and, where scans allow it, |fatMass change| < 0.4 kg
```

When all four hold, the app states it plainly and offers the two real options:

- **Cut ~150 kcal/day** from the target, once; or
- **Take a 7–10 day diet break at maintenance**, which is the better choice if
  the deficit has been running more than 10 weeks or energy ratings are low.

If precondition 2 or 3 fails, the message is different and more useful: *"weight
hasn't moved in 14 days, but food was only logged on 6 of them — log a full week
before changing anything."* Distinguishing "the diet stopped working" from "the
diet stopped being followed" is the entire point.

While only dinner is logged (§ 13) preconditions 2 and 3 cannot be tested, and
the card says that instead: *"Only dinner is logged, so the app cannot tell
whether intake is on target. Hold the plan and keep weighing."* It never offers
the cut or the break on intake it cannot see.

Water-weight noise is excluded by using the EWMA trend, never raw weights.

---

## 12. Weight trend — EWMA

Replaces the plain 7-day mean. Reacts faster to genuine change while still
ignoring day-to-day water swings.

```
α = 0.25
trend(d₀)   = weight(d₀)
trend(dₙ)   = α · weight(dₙ) + (1 − α) · trend(dₙ₋₁)
```

Short gaps are tolerated: missing days are simply skipped, since the EWMA
carries the previous value forward rather than requiring a complete window. The
chart draws the EWMA solid and the raw weights as faint dots.

**Long gaps restart the series.**

```
TREND_GAP_DAYS = 21
trend(dₙ) = weight(dₙ)                        if dₙ − dₙ₋₁ > 21 days
           = α·weight(dₙ) + (1−α)·trend(dₙ₋₁)    otherwise
```

Past three weeks the average is not smoothing noise, it is blending two
different periods. The first weigh-in back would be dragged three quarters of
the way towards a months-old number and would need about ten days to reach the
truth — which reads on screen as weight gain that never happened. 21 days sits
above the fortnightly scan cadence, so a normal scan-to-scan gap still smooths.

Worked on the five imported scans, which are 16, 52, 63 and 28 days apart:

```
21 Apr  94.9  →  94.90   restart (first)
07 May  93.0  →  94.43   smoothed (16 days)
28 Jun  91.7  →  91.70   restart (52 days)
30 Aug  93.6  →  93.60   restart (63 days)
27 Sep  94.0  →  94.00   restart (28 days)
```

Isolated scans months apart are not a series to smooth, so the trend equals the
reading. The app therefore shows 94.0 kg rather than 93.8.

---

## 13. PR detection

On session save, for each exercise compare against the stored bests:

```
newWeightPR = topSet.weight > bestWeight
newE1rmPR   = e1RM(topSet) > bestE1rm + 0.5        // 0.5 kg hysteresis
newVolumePR = exerciseVolume > bestVolume
```

Any hit surfaces immediately in the save confirmation and is flagged in the PR
table. Hysteresis on e1RM stops a rounding difference from reporting a PR every
single session.


---

## 13. Reading the Boditrax export

The account CSV is the input; `js/boditrax.js` is the only place that parses it.
Four conversions matter, and getting any of them wrong corrupts every
downstream target silently.

```
bmr      = BasalMetabolicRatekJ ÷ 4.184     8506 kJ → 2033 kcal
bodyFatPct = FatMass  ÷ BodyWeight × 100    26.7 / 94 → 28.4 %
waterPct   = WaterMass ÷ BodyWeight × 100   47.0 / 94 → 50.0 %
phaseAngle = |value|                        exported negative by convention
```

Neither percentage exists in the file. `RecentClothesWeight` is **not** applied:
`BodyWeight` already accounts for it, confirmed by checking the exported BMI
against 182 cm on all five scans.

### Import validation

The segments reconcile exactly in a sound export, so the parser checks its own
work rather than trusting it. A scan failing any of these is skipped and named,
and the rest still import:

```
Σ segments.fat    = fatMassKg      ± 0.15 kg
Σ segments.muscle = muscleMassKg   ± 0.15 kg
intracellular + extracellular = waterMassKg   ± 0.15 kg
30 ≤ weightKg ≤ 300
800 ≤ bmr ≤ 5000        catches a kJ value left unconverted
```

## 15. The goal percentage on the Today strip

The strip reads in percent of bodyweight, so a weight goal has to be converted
before it can be marked:

```
goalFatPct(long) = targetBodyFatPct                    = 15.0 %
goalFatPct(mid)  = (targetKg − leanMass) ÷ targetKg × 100
                 = (92 − 67.3) ÷ 92 × 100            = 26.8 %
```

It uses current lean mass, so the mark moves as lean mass does. Building 2 kg
of muscle lowers the fat allowed at 92 kg from 24.7 kg to 22.7 kg, and the
notch slides left: the same scale weight is a harder target on a leaner body.
Returns null if lean mass already exceeds the target weight, in which case the
notch is not drawn rather than drawn at zero.

---

## 13. Dinner boxes

### Macros of a food and a box

Every food stores figures per unit, so any quantity is one multiplication.
Menu rows are per 150 g:

```
perUnit = menuValue ÷ 150
Tandoori Chicken: 287 kcal ÷ 150 = 1.913 kcal/g    40.8 g ÷ 150 = 0.272 g protein/g
Brown Rice:       168 kcal ÷ 150 = 1.120 kcal/g     5.0 g ÷ 150 = 0.033 g protein/g

box = protein × proteinG + carb × carbG              (both 200 g)
    = 1.913 × 200 + 1.120 × 200 = 382.7 + 224.0 = 607 kcal
      0.272 × 200 + 0.033 × 200 =  54.4 +   6.7 =  61 g protein
```

A portion multiplies both box items: ¾ of that box is 455 kcal, 46 g protein.

### Price and spending

```
boxPrice = 10.80 (150 g + 150 g) + 3.80 (+50 g on each)  = SAR 14.60
weekSpend = Σ price of boxes with boughtOn in Sat … Fri
          = 4 × 14.60 = SAR 58.40                     (week of 26 Dec 2026)
```

Counted on the day bought, not the day eaten: the money left on Saturday. A box
thrown away still counts; one added by mistake is deleted and does not. Each box
keeps the price it was bought at, so changing `mealPlan.boxPrice` never rewrites
a past week.

### Checking a menu row

```
fromMacros = 4·carbs + 4·protein + 9·fat        (per 150 g)
flagged    = |fromMacros − kcal| ÷ kcal > 10 %
```

On the menu as received: Fish with Hot Pepper 120 vs 150, Spinach Pasta 180 vs
220, Grilled Potatoes 207 vs 164, White Rice 212 vs 187, and White Rice with
Vegetables (identical) are flagged. Kabsa Rice (7 %), Mashed Potatoes (9 %),
Sweet Potato (8 %) and Apollo Chicken (7 %) sit just inside. Chicken Biryani
passes the arithmetic but carries a written note: it is Grilled Chicken's row
with 0 g carbs, a copy error the formula cannot see.

### What dinner-only logging may not be used for

```
intakeTracked = prefs.foodScope === 'full'
kcalOn(date)  = intakeTracked ? Σ meal kcal : 0
```

Every formula that reads food as *the day's intake* goes through `kcalOn`:
measured TDEE (§ 4) and the plateau check (§ 11). With dinner alone, a 600 kcal
day would read as a 1,500 kcal deficit — measured TDEE would come out near
1,300 kcal and drag the calorie target to its floor. So both stand down while
`foodScope` is `'dinner'`. The dinner numbers are still stored in full and still
shown on the Food screen; they are simply never treated as the whole day.

