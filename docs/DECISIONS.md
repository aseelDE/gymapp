# Decision log

Decided in conversation on 2026-12-11. The authority when documents disagree.
Each entry records what was chosen, why, and what was rejected — so a future
change is made knowingly rather than by accident.

## Product

**D1 — The app's job is attendance first, analytics second.**
The user's stated problem is not capability or knowledge: he dislikes going to
the gym. He has a one-year membership bought in Sep 2026 and had attended for
one week by Dec 2026. So the product is optimised for the moment of logging a
visit, not for the richness of the data. One tap, no form.
*Rejected:* opening on a dashboard, requiring a workout log to count a visit.

**D2 — Three attendance states, not two.**
`went` / `missed` / `rest`. A miss is recorded deliberately, with an optional
reason chip (tired, busy, travel, sick, sore, no motivation, gym closed).
Reason: an unlogged day and a skipped day are different facts, and only the
recorded version makes adherence honest or reveals *which weekday* he fails on.
A pattern of red Thursdays is a schedule bug, not a willpower problem.
*Rejected:* inferring misses from gaps in the log.

**D3 — A missed day is called "Missed".**
Neutral wording, chosen over the user's own suggestion of "Disappointment day"
after discussion. Reason: the data is only honest if he keeps tapping the
button, and a shaming label makes people avoid the app exactly when the data
matters most. The red calendar dot carries the message without words.
*Note:* this was the user's call after hearing the argument; he agreed.

**D4 — Rest days are quiet.**
Fri and Sun show "Rest day" with no action buttons and no prompts. Steps,
weight and food can still be logged, which keeps the log streak alive without
pretending he trained.
*Rejected:* recovery prompts (walk/water/stretch) as nagging.

**D5 — Goal countdown is the hero stat on Today.** *(superseded by D48)*
"5.0 kg to go · 73 days" above everything else. Chosen over streak, cost per
visit and weekly attendance, because a streak is demoralising the day it breaks
and the goal is the reason he is going at all. The other three are stat tiles
below it.

**D6 — Body measurements (waist, chest, arm, thigh) are out of scope.**
Originally proposed to catch recomposition that the scale hides. Dropped
because the user has biweekly Boditrax scans, which measure fat mass and muscle
mass directly — a strictly better signal than a tape measure.

**D7 — Goals are tracked on three tracks: fat mass, scale weight, strength.**
Fat mass is primary. Reason: a scale-only goal can be satisfied by losing
muscle and water, which is what an aggressive cut does and why the weight
returns. Strength PRs are the third track because in a 10-week beginner block
they move faster and more visibly than body composition.

**D8 — Two goals, both editable.**
Mid: **92 kg by 22 Feb 2027** (15 Ramadan 1448). Long: **15% body fat**, with
the target weight computed from measured lean mass, not from height.
Reason for the long goal being a body-fat percentage: BMI's "healthy" range for
182 cm is 61–82.5 kg, and the bottom of that range would require losing ~36 kg,
mostly muscle. Only the top edge is relevant to a lifter, so the useful target
is `lean mass ÷ (1 − 0.15)` — about 83–86 kg on current estimates, to be fixed
by the first scan.

**D9 — Ramadan is a normal training block, not a maintenance phase.**
Initially specced as maintenance; corrected by the user, who trains at night
after iftar. Phases therefore carry a `rateMultiplier`, defaulting to 1.0, that
can be lowered if a block genuinely goes badly. Ramadan 1448 begins 8 Feb 2027,
so it covers the final two weeks before the mid-goal date.
*Consequence:* the mid-goal projection improved from ~92.5 kg to ~91 kg, which
makes 92 kg a comfortable target rather than a tight one.

**D10 — Fitness-band calories are logged but never spendable.**
Steps and band calories are entered manually from a Xiaomi band. Band calories
are shown as a trend only. See `CALCULATIONS.md` for the reasoning: wrist
trackers overestimate burn, and TDEE already includes training, so adding them
to the food budget double-counts the same activity.
*Steps are used properly*: the 7-day step average selects the activity
multiplier instead of the user guessing it — a ~600 kcal spread.

**D11 — No historical data seeding.**
The user's Mar 2026 cycle (98 → 93 kg, ~6 kg fat in two months) informs the
*projection rate* but is not entered as data. His decision.

**D12 — Schedule: gym Sat/Mon/Tue/Wed/Thu, rest Fri/Sun.**
Five days, chosen by the user over a recommended four. Push/Pull/Legs runs as a
*continuous rotation* across those five days rather than a fixed weekly plan,
so each muscle group is trained ~1.7×/week. The app computes the next day in
the rotation from history so he never has to.
*Flagged at the time:* five days is a lot for someone restarting on a
motivation problem. Resolution: the miss-logging will answer it within three
weeks, and the schedule is editable, so dropping to four costs nothing.

**D13 — Split content follows what the user actually does.**
Push = chest + triceps. Pull = back + biceps. Legs = legs + **shoulders**.
Shoulders on leg day is unconventional — a recommendation to move shoulder
press to Push day was made and declined. It is a legitimate arrangement (it
keeps Push short) and all exercise names are free text anyway.

**D14 — Cardio lives on the lifting session, not its own day.**
20–25 minutes, logged in a separate cardio block on the same session, so
cardio minutes total separately and never pollute strength numbers. A
cardio-only day still counts as a visit.

## Technical

**D15 — Offline means "runs with no network", not "never touched the internet".**
The code is downloaded once over HTTPS; the data never leaves the phone. This
distinction was put to the user explicitly and accepted.
*Rejected:* a pure `file://` copy on the phone (iOS makes local HTML files
unusable in practice and local storage is easily lost); LAN hosting from the
laptop (a plain-HTTP origin is not a secure context, so no service worker, so
no offline).

**D16 — A home-screen PWA, not a single HTML file.**
iPhone forced this: `index.html` + `manifest.json` + `sw.js` + icons. Originally
specced as one portable file; abandoned once the target device was known to be
an iPhone.

**D17 — GitHub Pages is the host.**
Free, permanent, HTTPS, and gives version history for free. Alternatives
offered: Cloudflare Pages, Netlify.

**D18 — localStorage, with mandatory export/import.**
Chosen for simplicity. The risk is real and accepted: iOS may clear storage
under space pressure, and deleting the home-screen icon destroys the data. The
app therefore prompts for a JSON backup every two weeks.

**D19 — No notifications, no haptics.**
Web push needs a server, which breaks the offline requirement; iOS gives web
apps no vibration API. The goal countdown does the reminding instead. Told to
the user up front.

**D20 — Design: dark glass, electric blue accent.**
Chosen from three directions (dark glass / bold blocks / clean minimal) and
four accents. Native iOS patterns throughout — collapsing large titles, bottom
sheets, safe-area insets, spring motion, Fitness-style progress arcs.
See `DESIGN.md`.

**D21 — English only.** Gym and Boditrax terminology already reaches him in
English, so nothing needs translating in his head. Arabic and a bilingual
toggle were both offered and declined.

**D22 — Build everything in one pass.**
The user chose the full seven screens before Sunday 13 Dec over a staged
core-first build.

---

## Added 2026-12-11, after the main plan

**D23 — The fat-loss rate is learned, not hardcoded.**
The user asked for this directly: 0.7 kg/week is a guess from one past cycle.
The app fits a weighted regression through his own scan history and shrinks it
toward the 0.7 prior while scans are few, naming the source in the UI.
See `CALCULATIONS.md` § 9.

**D24 — Progressive overload engine is in.**
Double progression per exercise, suggesting today's weight and reps from last
session's performance, always overridable. Chosen as the highest-value training
feature: beginners stall mostly by repeating the same weight by default.

**D25 — Plateau detector is in.**
Fires only when intake was genuinely controlled, so it can distinguish "the
diet stopped working" from "the diet stopped being followed" — and says which.
Offers a 150 kcal cut or a planned diet break.

**D26 — EWMA replaces the 7-day mean for the weight trend.**
Not a feature, a better formula for one already specced. α = 0.25, tolerant of
missing days.

**D27 — PR detection on save.**
Trivial addition on top of the PR table already in the spec, with 0.5 kg
hysteresis on estimated 1RM so rounding noise doesn't fake a PR.

**Deliberately declined** (offered and not taken, so don't re-propose without
asking): weekly volume per muscle group, deload/fatigue flag from energy and
resting HR, consistency score in place of the streak.

**No third-party libraries.** Confirmed with the user: the offline requirement
and the no-build-step rule mean everything is plain JS. Charts, regression,
EWMA and date maths are all hand-written. "Skills" are instruction sets for
Claude, not runtime dependencies — nothing is downloaded into the app.

**D28 — `frontend-design` and `webapp-testing` skills installed** (from
github.com/anthropics/skills, with the user's explicit permission). The first
is used to raise UI quality and is the source of the design revision in
`DESIGN.md`; the second drives a real browser with Playwright so layout
breakage is caught here rather than on the user's phone.
*Also considered and declined:* community "awesome Claude skills" lists — large
but almost entirely SaaS and workflow integrations, nothing relevant to a
vanilla offline PWA.

**D29 — No third-party runtime libraries, but for a stated reason.**
Correction to an earlier overstatement: offline forbids *fetching at runtime*,
not bundling. Libraries were assessed on merit and declined: uPlot (25–45 KB,
MIT, no build step) draws to canvas, which forfeits the CSS control the design
needs; Chart.js is heavier with the same objection; Framework7 and Konsta UI
are heavy and Konsta needs a Tailwind build; a stats package is not worth
importing for 20 lines of regression; Workbox needs a build step. Seven small
hand-written SVG charts and a 40-line service worker win on control and on
nine-months-unmaintained reliability.

**D30 — One bundled display typeface for numerals.**
Interface text stays on the iOS system stack so the app still reads as native;
large figures get one open-licence display face, bundled and subset to the
glyphs used (~8–15 KB). Rejected: system font only (typographically the default
every iOS web app makes), and a full two-face pairing (stops looking like an
iOS app, which cuts against the native brief).

**D31 — The tab bar is a floating island with a sliding pill.**
From a reference recording the user supplied. The indicator travels between
tabs with a squash-and-stretch rather than reappearing, the active icon
crossfades outline to solid, and the label takes the accent. The bar is built
once and only repainted, or the pill cannot animate.
*Not reproduced:* the liquid refraction smearing icons as the pill passes.
That is a native GPU shader; an animated SVG displacement filter is the only
web equivalent and is far too slow on an iPhone. Told to the user up front.
Island geometry confirmed as shipped: 12px inset, 58px tall, 22px corners.

**D32 — The app stays dark.** The reference was a light theme; the user
confirmed he wanted only its tab behaviour. Light mode and an automatic
light/dark pair were both offered and declined. The chart palette is validated
against the dark surface and would need re-validating for a light one.

**D33 — The collapsing header must never change the document height.**
It did, and the result was a loop: collapsing dropped the subtitle, the page
got shorter, the scroll position moved, the header expanded again. Visible as
a blinking header and, on short pages, a layout jump on every tab change.
Three guards now, all required: fixed header height with the subtitle fading
rather than being removed; different thresholds entering (28px) and leaving
(10px); and no collapsing at all below 80px of available scroll.
**Any future change to the header must preserve all three.**

**D34 — The chrome is an app shell. Nothing in it is positioned.**
The tab island kept moving between screens on the user's iPhone. Measured from
his screenshots: 144px from the bottom on Today, 156px on Food, **285px on
Workout** — the one screen with nothing to scroll. Two fixes were tried and
both failed on the device: a fixed dock pinned to `bottom: 0`, and forcing the
page to be at least a viewport tall. `position: fixed` simply does not hold at
the bottom of the viewport there when a page has no overflow.

The layout no longer relies on it. `<body>` is exactly one screen tall
(`100dvh`) and is a flex column: header, `<main>`, tab dock. **Only `<main>`
scrolls.** A row of a flex column cannot drift, whatever the content does.

Consequences any future change must preserve:
- the header is `position: relative`, not sticky — the flex row holds it
- the collapse reads `main.scrollTop`, never `window.scrollY`
- a tab change resets `main.scrollTop`, never `window.scrollTo`
- `.sticky-save` sticks inside `<main>` at `bottom: 4px`
- the page as a whole no longer rubber-bands; this is wanted, not a side effect

**D35 — The tab bar is icons only.**
The pill originally enclosed the icon and its label together, which left both
pressing against its edges. Wrapping the icon alone fixed the crowding, and
the user then asked for the labels to go entirely. With five tabs the icons
carry the meaning. Icons are 24px, the bar 54px, and the pill tracks the
icon's own box with its own padding.
Each tab keeps an `aria-label` and a `title`, so the name is still announced
to assistive tech and on a long press — identity never rests on the icon alone
for someone who cannot see it.

**D36 — The rest-day action is a full-width quiet button.**
It was a pill beside the text, wide enough to wrap onto two lines, which read
as warped. Text first, button beneath, full width, one line.

**D37 — Scans are imported from the raw Boditrax CSV, never trimmed by hand.**
Boditrax exports the whole account as a multi-section CSV. The user's instinct
was to delete the rows he didn't want and convert to xlsx before importing.
That hand-edit is the only step in the pipeline that can corrupt data, it has
to be repeated every fortnight, and it throws away the scan history that makes
the rate learner work. The app takes the file exactly as it downloads.
Rejected: parsing xlsx. It meant hand-rolling a ZIP reader against
`DecompressionStream` for no gain once CSV was available.

**D38 — The login section is discarded at the parser.**
The export's fourth section holds the account email and ten login IP
addresses. It is dropped inside `js/boditrax.js`, before anything is stored,
not filtered later at the display layer. Anything that reaches `localStorage`
also reaches the JSON backup, and neither has any business holding the user's
IP addresses. The raw export is in `.gitignore` for the same reason.

**D39 — A scan is keyed on its own timestamp, and deletes are remembered.**
All 34 rows of one scan share a `CreatedDate` to the second, so that timestamp
is the identity. Import is an upsert: known scans are left untouched and
re-importing the same file changes nothing. Because every future export still
contains the old scans, deleting one by hand has to record its `scanId` in
`dismissedScans`, or the next import resurrects it.

**D40 — Scans taken before the program are history, not evidence.**
The five imported scans (21 Apr – 27 Sep 2026) all predate `programStartDate`.
They measure a period the user was not following this plan: 0.15–0.19 kg of fat
per week, against the 0.70 prior. Feeding them to the rate learner would have
the app announce "your measured rate: 0.31 kg/week, from 5 scans" on day one —
a confident number describing the wrong regime. They stay in the charts, they
still pin lean mass, and they are excluded from `n` until two scans exist on or
after the start date. `isPrePlan` is derived from the date, never stored, so
moving the start date reclassifies every scan correctly.

**D41 — The long goal is pinned by the scan, and it moved.**
`CALCULATIONS.md` carried 83–86 kg as a provisional band. Measured fat-free
mass is 67.3 kg, so 15% body fat implies **79.2 kg**. Landing at 85 kg at 15%
would need 72.2 kg of lean mass, about +5 kg. That reframes the plan from
"lose 11 kg" to "lose fat and build roughly 5 kg of lean" — and segmental data
shows leg muscle falling across all five scans, which is the opposite.

**D42 — The body map is an anatomical outline read as an instrument.**
Five shape studies were built and compared (`docs/prototypes/body-shapes.html`):
anatomical, blueprint, slabs, particle field, discrete meter. The chosen form is
a hybrid: an anatomical silhouette, so the screen still says "you", carrying a
calibrated 0–100 scale and a readout tagged at each region's own waterline, so
it is a measurement rather than a picture. Slabs read more clearly but stop
being a body, which is the only reason to prefer this over a bar chart.
Rejected: Boditrax's own particle cloud. Its dot density is identical whether a
region holds 1.4 kg or 17.6 kg, so it looks like data and encodes none.

**D43 — Water is tinted, not filled.**
Filling the silhouette to 50% puts the waterline at the hips, which reads as
"the water is in my legs". Boditrax measures no per-limb water, so the body
carries a uniform wash and the intracellular/extracellular split moves to a
stacked bar. The gauge metaphor is used only where the data is actually
segmental.

**D44 — Segment deltas carry no good/bad colour.**
Fat up was drawn red and fat down blue. That is the app passing judgement, it
breaks on the Muscle tab where the meaning inverts, and it conflicts with the
tone rule that a number is information. The sign carries the direction.

**D45 — Every number the scan carries is shown, in two groups.**
The readout listed nine figures and silently dropped the rest, so BMI, fat-free
mass, the two Boditrax indices and phase angle were stored but invisible. They
are now in an **Also measured** group under a rule, kept apart from the main
list because none of them drives a target: they are context, not evidence.
Mixing them in would imply the app acts on them.

**D46 — BMI is derived at display, never read from the scan.**
Boditrax exports BodyMassIndex and the parser keeps it, but the app computes
BMI from that scan's weight and the stored height instead. A stored copy can
disagree with the weight printed beside it; a derived one cannot. It also means
a hand-entered scan gets a BMI without another field to fill. The parsed value
survives only as the height cross-check described in CALCULATIONS §13.
BMI is shown with a neutral delta and no colour: it is not a goal (see D8).

**D47 — The app updates itself; the build is visible in Settings.**
Bumping CACHE_VERSION installs a new version but does not make the running
page use it: the modules already loaded stay loaded. On a desktop the next
reload fixes that. An iPhone home-screen app is resumed from memory rather
than relaunched, so it can sit on an old build for days — which is exactly
what happened after the Boditrax release: the code was live on Pages and the
phone kept showing the previous screen.

So the app now checks for a new version every time it returns to the
foreground, and reloads once when one takes over. The reload is deferred while
a sheet is open, so it can never interrupt an entry. Data lives in
localStorage, so a reload costs nothing.

The About card names the running build (`Build v9`). Rejected: an update
banner with a “reload now” button. For a single-user app with nothing unsaved
it is a prompt whose only sensible answer is yes.

**D48 — Fat mass replaces the goal countdown as the hero on Today.**
D5 put `5.0 kg to go` and a progress arc above everything, reasoning that the
goal is why he trains. The imported scans disproved the premise: across five
of them the scale moved −0.9 kg while fat fell 4.4 kg and muscle rose 3.5 kg.
A scale-derived hero would have reported almost nothing happening during the
only period where everything happened — and D7 already says fat mass is the
primary track, so the hero was contradicting the goal model.

Two further faults, both raised by the user. The arc read empty on the day the
goal started and would stay empty through the first week of weigh-ins, because
the trend has to walk 77 days from the last scan to the present. And “kg to
go” is not the subtraction it looks like: it is the smoothed trend minus the
target, so weighing 97 would have shown 2.6 kg rather than 5.

The hero is now fat mass, with the fat and muscle change since the first scan,
a composition strip, and scale weight demoted to one of three supporting
figures. It moves fortnightly rather than daily, which is honest: that is how
often the number is actually measured.

*Rejected:* calories left today — it drives a decision but belongs on Food;
and attendance — already covered by two tiles directly below.

**D49 — The composition strip is a share, not a progress bar.**
The replacement needed something to look at, but another dial would have
repeated the mistake. The strip shows fat as a percentage of bodyweight with a
notch at the 15% goal: it answers “how much of me is fat”, a fact, rather than
“how far along am I”, a projection. It cannot read empty on day one and it
cannot go backwards for reasons that are an artefact of smoothing.

**D50 — The weight trend restarts after 21 days of silence.**
The EWMA had no notion of a gap, so the first weigh-in after the Boditrax
import would have been averaged against a 27 September reading carried 77 days
forward: weighing 97 kg would have displayed 94.6, then crept to 96.8 over ten
days. Ten days of apparent weight gain, caused entirely by the app catching up
with itself. The user spotted this by asking what a 97 kg weigh-in would show.

Past the threshold the series starts again from the reading itself. 21 days is
above the fortnightly scan cadence, so scan-to-scan smoothing survives.

*Rejected:* interpolating across the gap, which invents weights that were
never measured; and widening α after a gap, which is the same lie told more
slowly.

**D51 — The service worker fetches past the HTTP cache, and Settings can
reinstall the app.**
D47 made the app reload itself when a new worker takes over, and it still
showed the old screen. The reason was a layer below: GitHub Pages serves these
files with `max-age=600`, and both `cache.addAll()` on install and the
background revalidation in the fetch handler go through the HTTP cache by
default. A new version could therefore install itself out of Safari's
ten-minute-old copies and cache, faithfully, the build it was meant to
replace. Reloading only restarted the loop.

Both now use `new Request(url, { cache: 'reload' })`, which bypasses it. The
worker script itself was never affected — browsers already fetch that from the
network — which is why shipping this fix can break the loop on a device stuck
inside it.

Settings › About also gained **Reinstall the latest version**: delete every
cache, unregister every worker, reload. Only the app's own files live there, so
it cannot touch the data. Kept despite the automatic path working, because a
cache bug by definition prevents its own fix from arriving.

**D52 — The Today strip marks the mid goal by default, switchable in Settings.**
D48 shipped the strip marked against the long goal, 15% body fat. That is the
destination, not the thing being worked on: at 28.4% it sits almost the width
of the strip away, and nothing within the next ten weeks moves it visibly. The
mid goal is the one with a date on it.

**Settings › Today screen** chooses which is marked, stored as
`prefs.heroGoal` (schema 3). Default mid. An absent or completed choice falls
back to the other goal rather than leaving the strip unmarked.

The mid goal had to be converted to a percentage to be markable at all, which
turned out to be worth showing: 92 kg is 26.8% fat only at the current 67.3 kg
of lean mass, and that number tightens as he builds muscle. The weight target
alone hides this; the strip makes it visible.

**D53 — The shell is pinned to the layout viewport, not sized with `dvh`.**
Installed on the Home Screen the tab island floated 91pt above the bottom of
the screen where the CSS asks for 44. Measuring the screenshot settled it: the
header came out at exactly 121pt, which is `env(safe-area-inset-top)` of 47 plus
74, so the insets were live and the top was right. The shell was simply 47pt
short — the same 47pt. With `viewport-fit=cover` and a translucent status bar,
iOS draws the page under the status bar but resolves `100dvh` to the viewport
without it.

`position: fixed; inset: 0` pins the body to the layout viewport, which is the
whole screen in standalone and the usable area in Safari. It cannot be short by
an inset it never consults. The flex shell is unchanged, so the tab dock is
still a row that cannot drift (the reason it stopped being `position: fixed` in
the first place) — verified by scrolling 1200px and re-measuring.

**D54 — The dock clears the home indicator by `sab − 10px`, not `sab + 10px`.**
The full 34pt inset is meant for a bar that reaches the screen edge. The island
floats and already has a margin of its own, so the inset on top of it read as a
gap. `max(sab − 10px, 10px)` gives 24pt installed and leaves Safari, where the
inset is 0, at the 10px it always had. The toast reads the same variable so the
two can never disagree.

**D55 — The Food tab is hidden by default, and switchable.**
Food is the one screen that has to be filled in every day, and the user is not
logging meals at the moment. An empty screen is worse than no screen: it reads
as a standing reproach, which the tone rules exist to prevent.

Hidden, not removed. `prefs.showFood` (schema 4, default false) drops it from
the tab bar, which regrids to four, and `go('food')` redirects to Today so no
stale link can reach it. **Settings › Screens** turns it back on. Nothing
logged is deleted while it is hidden, the food library is untouched, and the
calorie and protein targets are still computed — they just have no screen.

*Rejected:* deleting `view-food.js`. The data model, the targets and the
library all remain live, so the only thing deletion would buy is a smaller
precache, at the cost of making the decision hard to reverse.

**D56 — The tab bar stays. Today changes inside it.**
A redesign was built that deleted the tab bar and made Today the only screen,
with every other view rising over it as a panel. The user rejected it: the tab
bar was never up for removal, and agreeing that a layout was the best of three
was not agreement to throw the navigation away.

So the tab bar, its icons and its sliding pill are unchanged, and every screen
is still a screen. What survives from that work is what Today looks like
*within* the tabs: the log as a single large button, and a grid of tiles under
it (D57). Settings keeps its own redesign (D58).

*Recorded because it was a real mistake and an expensive one:* "this option is
the best so far" is a judgement on a comparison, not consent to everything that
option implied. Ask before removing something the user has used every day.

**D57 — Today is a summary of tiles, each one a door.**
Six candidates, five of which survive on the user's data today: weight against
the last scan, weight left to the mid goal, this week's five slots, when the
next scan is due, the last PR, and cost per visit. A tile whose number cannot
move yet is left out rather than drawn empty — the PR tile does not exist
until a session is logged.

Fat mass was the first tile and the user replaced it with weight-versus-last-
scan: the scan figure is already two taps away on the Body panel, and weight
is the number that changes between scans. Fat mass keeps the Body panel.

**D58 — Settings is eight tiles, not eight cards.**
It was one long scroll, and the things at the bottom — backup above all — were
found only by scrolling past everything else. Each group is now a tile showing
the value it controls (`5 days`, `2,180 kcal`, `Food off`), opening as a
focused sheet. The two switches worth having in reach, the Food tab and which
goal the strip marks, sit below the grid instead of inside a sheet.

**D59 — A set is dialled with steppers and committed as a chip.**
Sets were four number inputs a row. Mid-set, one thumb, sweaty hands, a
keyboard over half the screen: the wrong instrument. Weight and reps are now
two 44px steppers (±2.5 kg, ±1 rep); `+ set` commits the dialled values as a
chip, and tapping a chip removes that set with an Undo.

The dialled values are a **draft held in the module, never in the database**.
An unperformed set is not a set, and must not survive a reload looking like
one. For the same reason starting a session from a template no longer writes a
blank set per exercise: the template dials the steppers in instead.

Chips carry each set's real index, so hiding a blank set left by an older
session cannot make a tap delete the wrong one.

**D60 — Pre-programme scans are drawn dashed.**
The follow-up left open by D40. Scans from before the programme are history,
not evidence of what this block is doing, so they are kept out of rate learning
— and now they look different from the ones that count. Dashed is before,
solid is since. On today's data every line is dashed, which is the honest
picture: the programme has no scans yet.

**D61 — The fat-mass headline lives on Body.**
It opened Today until the log took that place (D57). Rather than lose it, it
now opens Body: the big number, the change in fat and muscle since the first
scan, the composition strip with the goal notch, and scale / muscle / visceral
beneath. Body is the screen that owns the number, and the Weight tile on Today
is two taps from it.

**D62 — A number opens into the body it was measured from.**
The last board in the redesign that had no code behind it. Tapping the fat-mass
headline on Body opens a sheet holding the same number, the silhouette filled
to the fat share, and the five regions it divides into.

It reuses the body-map silhouette and its waterline convention rather than a
second drawing, so the picture and the percentage are one statement: fill height
*is* the datum, here and in the map below. The regions are listed in kilograms
because they sum to the headline — anyone can check it.

A region the scan did not measure reads **not measured**, never `0.0`. A scan
with no segments at all says so instead of showing an empty list, and the only
action in the sheet is **Import a scan**, because that is the single thing that
would change any of these numbers.

The headline is a button with no fill and no border. It must stay a readout; a
chevron is enough to say there is more behind it.

**D63 — Food tracks dinner, from the boxes bought on Saturday.**
Dinner is Healthy Meals boxes bought each Saturday for Sunday to Thursday —
one protein and one carb, both upgraded to 200 g. Lunch is eaten at work and
cannot be measured, so the user chose to leave it out entirely rather than
estimate it; breakfast and snacks go too. The Food tab comes back on (it was
hidden by D55 because nothing was being logged; now something is).

The screen is built around the fridge, not around a form: on Saturday the
week's boxes are entered once, and each night dinner is **one tap** on the box
eaten, with Undo — the same rule as attendance. A dinner that was not a box
still goes through the library search.

*Rejected:* a four-slot day with lunch and breakfast left empty — four empty
slots a day is the standing reproach D55 hid the screen to avoid. *Rejected:*
planning boxes onto days. The week of 26 Dec had four boxes for five days
because of travel; counting boxes needs no plan to be rearranged.

**D64 — The menu goes in as received, and its doubtful rows are marked.**
The 20 items are imported verbatim from the spreadsheet, per gram from its
per-150 g rows, with carbs and fat (new optional fields on any food). Several
rows do not add up — their macros give a calorie figure more than 10 % from the
stated one — and one, Chicken Biryani, is plainly Grilled Chicken's row copied
with the carbs zeroed. The app marks them with a **check** badge and the reason
instead of silently correcting them: only the box label knows the true numbers.
Saving the food clears the mark.

*Rejected:* recomputing kcal from macros. It would be confidently wrong
whenever the macro is the bad number rather than the calories.

**D65 — Dinner alone is never read as a day's intake.**
`prefs.foodScope = 'dinner'` switches off every calculation that treats the
food log as what was eaten that day: measured TDEE and the plateau check's
intake conditions. Left on, a 600 kcal dinner would read as a day at a third of
the budget, measured TDEE would come out near 1,300 kcal, and the calorie target
would fall to its floor — the app would be advising on numbers it does not have.
For the same reason the Food screen shows dinner's own figures and no bar
against the daily target.

The targets themselves are unaffected: they come from BMR and steps until there
is a full food log to measure against. `foodScope` has no switch yet; it becomes
`'full'` only if lunch is ever tracked.

*Rejected:* estimated lunch buttons (light / normal / heavy) and a "dinner
budget" (target minus an assumed lunch). Both put a guess into the one place the
app is meant to be measured.

**D66 — Spending is counted on the day a box is bought.**
Each box records the price it was bought at (SAR 14.60 = 10.80 + 3.80 for the
200 g upgrade), and the week's spend is the sum over boxes bought in that
Saturday-to-Friday week. A box thrown away still cost money and still counts; a
box entered by mistake is deleted. Prices live in **Settings › Foods** and apply
only to boxes added afterwards.

