# Design system

**Direction: dark glass.** Near-black base, frosted translucent cards, a soft
blue glow behind the hero stat, Fitness-style progress arcs. Native iOS
patterns throughout — it should be indistinguishable from an App Store app.

Everything here must work with **zero network assets**: no web fonts, no icon
packs, no remote images.

---

## Tokens

```css
/* surfaces */
--bg:            #0B0D10;   /* page base, near-black with a blue cast */
--surface-1:     #191919;   /* card fill, used at 60% + blur */
--surface-2:     #202327;   /* raised card, sheets */
--hairline:      rgba(255,255,255,.08);
--glass-blur:    20px;

/* text */
--text-1:        #EFEFEF;
--text-2:        #9C9C9C;
--text-3:        #6B6F76;   /* captions, axis labels */

/* accent */
--accent:        #338CED;
--accent-dim:    #1B64BE;
--accent-glow:   rgba(51,140,237,.28);

/* status */
--good:          #0AAC23;   /* a logged visit */
--critical:      #DC3C3D;   /* a missed day */
--warning:       #FBB315;

/* chart series — validated for colour-blind separation on #191919 */
--series-1:      #338CED;   /* fat mass */
--series-2:      #E76624;   /* muscle mass */

/* radii & spacing */
--r-card:        20px;
--r-control:     14px;
--r-pill:        999px;
--gap:           12px;
--pad:           16px;
```

**Type.** The iOS system stack — which is the genuinely native font and costs
nothing to load:

```css
font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text",
             system-ui, sans-serif;
font-variant-numeric: tabular-nums;   /* on every stat, always */
```

| Role | Size / weight |
|---|---|
| Large title (collapsing) | 34 / 700 |
| Hero number | 44 / 700, tight tracking |
| Section header | 20 / 600 |
| Body | 16 / 400 |
| Stat tile value | 24 / 600 |
| Caption, axis | 13 / 500, `--text-3` |

Minimum touch target **44 × 44 px**. Body text never below 15px.

---

## Components

**Glass card** — `--surface-1` at 60% opacity, `backdrop-filter: blur(20px)`,
1px `--hairline` border, `--r-card`, and a soft drop shadow. The standard
container for everything.

**Hero arc** — an SVG ring showing progress toward the mid goal, with the
remaining kilos as the centred hero number and the date line beneath. A radial
`--accent-glow` sits behind it, blurred, no hard edges. The arc sweeps on mount.

**Action buttons** — `I WENT` is a filled accent pill, full width, 56px tall.
`I didn't go` is a glass pill beside it at the same height but secondary
weight. After logging they collapse into a single confirmation row with `Undo`.

**Stat tile** — glass card, caption above, value below in tabular numerals,
optional delta chip (`--good` / `--critical`) in the corner.

**Bottom sheet** — the logging surface for reasons, food items and new scans.
Slides up on a spring, rounded top corners at 28px, a grabber bar, dismissed by
drag or backdrop tap. Never a blocking dialog.

**Bottom tab bar** — 5 tabs, glass with blur over the page, inline SVG icons at
a matched 1.75px stroke, label beneath, accent fill on the active tab. Respects
`env(safe-area-inset-bottom)`.

**Collapsing header** — large title shrinks into a compact title bar on scroll,
the iOS large-title behaviour, driven by a scroll listener on transform only.

**Progress bars** — calories and protein, 8px tall, `--r-pill`, accent fill;
protein gets equal visual weight to calories on purpose.

**Empty states** — an outlined icon, one line of what will appear here, and the
action that fills it. Never a blank panel.

---

## Motion

```css
--ease-spring: cubic-bezier(.22,1,.36,1);
--t-fast: 140ms;  --t-base: 240ms;  --t-sheet: 380ms;
```

- Transform and opacity only. No animating layout, width, height or filters.
- Sheets: slide + fade on `--t-sheet` with the spring curve.
- Tabs: cross-fade `--t-fast`, no sliding content.
- Stat values count up over `--t-base` when they change.
- Arcs sweep from 0 on mount; never re-animate on every re-render.
- Respect `prefers-reduced-motion: reduce` — all of the above become instant.

---

## iOS specifics

```html
<meta name="viewport" content="width=device-width, initial-scale=1,
      viewport-fit=cover, maximum-scale=1">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="theme-color" content="#0B0D10">
```

- `viewport-fit=cover` plus `env(safe-area-inset-*)` padding on the header and
  tab bar, so nothing hides under the notch or home indicator.
- `maximum-scale=1` stops the double-tap zoom that makes a web app feel like a
  web page. Inputs must be ≥16px or iOS zooms on focus anyway.
- `-webkit-tap-highlight-color: transparent`, and `touch-action: manipulation`
  to kill the 300ms tap delay.
- `overscroll-behavior: none` on the page, `contain` on scrollers, so the whole
  app doesn't rubber-band.
- `manifest.json`: `display: standalone`, `background_color: #0B0D10`,
  `theme_color: #0B0D10`, 180/192/512px icons.
- No haptics — iOS gives web apps no vibration API (D19).

---

## Charts

Hand-drawn inline SVG, no library. Dark surface `#191919` throughout.

| Chart | Form | Colour |
|---|---|---|
| Weight trend | line (7-day mean) + faint raw dots + goal corridor band | accent, band at 12% accent |
| Fat vs muscle | two lines, legend **and** labels at the line ends | `--series-1` / `--series-2` |
| Sessions per week | bars, 12 weeks, target line at 5 | accent |
| Cardio minutes | bars, 12 weeks | `--accent-dim` |
| Strength per exercise | line, picker above | accent |
| Steps | bars, 14 days, target line at 8,000 | accent |
| Attendance calendar | month grid of cells | see below |

Calendar cells: solid accent shaded by session volume (`#1B64BE` → `#2370CD` →
`#338CED`), a `--critical` ring for a logged miss, `--text-3` dot for a rest
day, hollow hairline outline for a planned day never logged.

Rules, all non-negotiable:

- **Never two y-axes.** Two measures of different scale get two charts.
- Fat and muscle are distinguished by **label as well as colour** — the blue
  and orange pair is validated for colour-blind separation, and the labels mean
  identity never rests on colour alone.
- Bars: 4px rounded top only, anchored to the baseline, 2px gap between
  neighbours.
- Lines: 2px stroke, markers ≥8px with a 2px surface ring where they overlap.
- Grid and axes recede — `--text-3`, hairline weight, no heavy frames.
- Labels on selected points only. Never a number on every data point.
- Every chart has a tap tooltip and a `Show data` toggle revealing the table.
- Colour follows the entity, not its rank: filtering must never repaint a series.

---

## Revision after installing the `frontend-design` skill

That skill carries a calibration list of traits that read as AI-generated
default design. **This spec, as first written, hit three of them:** a near-black
background with one bright accent; identical rounded cards with a single
border-radius and the same soft shadow, plus a gradient wash as decoration; and
tinted near-black with middle-dot meta strings and tracked-out all-caps labels.

The direction stands — the user chose dark glass from three options, and a
brief's stated direction wins. The *execution* changes:

1. **Radius carries hierarchy.** Not 20px on everything. The hero, the stat
   tiles, the sheets and the list rows each get geometry appropriate to their
   level. Pick the set deliberately at build time.
2. **No middle-dot meta strings.** `73 days · 22 Feb` becomes two typographic
   levels, not one string joined by dots. Same for the exercise previews.
3. **No tracked-out all-caps.** The primary button reads `I went`, not
   `I WENT`.
4. **Boldness spent in one place.** The goal arc is the memorable element.
   Everything else is quiet and disciplined. Not every card gets a glow.
5. **Grounded in the subject matter.** The subject is *measurement* — scan
   readouts, loaded plates, scale digits, chalk — not generic fitness gloss.
   Visual decisions should come from that vernacular.
6. **Motion: one orchestrated moment, not scattered effects.** The arc sweep on
   open is the moment. Fade-and-slide-up on every card is the generic default
   and is out. Motion that answers a tap stays.

### Typography — one bundled display face

Offline permits bundled fonts; only runtime fetching is forbidden. Decision:

- **Interface text**: the iOS system stack, so it still feels native.
- **Numerals**: one open-licence display face, bundled, used *only* for the
  large figures — goal countdown, lifted weights, scan values.
- **Subset to the glyphs actually used** (digits, `.`, `,`, `%`, `+`, `−`, `/`,
  `kg`) which brings the file to roughly 8–15 KB.
- Must have true tabular lining figures, and hold up at 44px.
- Candidates to compare side by side at build time, not chosen in the
  abstract. A wide, slightly industrial numeral reading like an instrument
  readout suits an app whose subject is measurement.
- The font file is cached by `sw.js` like any other asset, and `font-display`
  is irrelevant offline but set to `block` for the first load.

### Process to follow before writing any UI code

Per the skill: work in two passes. First produce a compact design plan — 4–6
named hex values, the typefaces and their roles, a layout concept with ASCII
wireframes and alignment guidance, and the principles that make this app's
screens specific to it. Then review that plan against this brief and cut
anything that reads as the default you would produce for any similar app,
saying what changed and why. Only then write code. Screenshot and critique
while building — `webapp-testing` is installed for exactly that.

---

## Layout, as built

The chrome is a **flex column exactly one screen tall** — see `DECISIONS.md`
D34. There is no `position: fixed` in the layout, and reintroducing it is how
the tab bar starts drifting again on iOS.

```
body (100dvh, flex column, overflow hidden)
├── header.hdr        flex: 0 0 auto   fixed height, title collapses in place
├── main              flex: 1 1 auto   the only scroller
└── div.tabdock       flex: 0 0 auto   padding bottom = safe area + 10px
    └── nav.tabs      the island, 54px tall, 12px inset, 22px corners
        ├── span.pill tracks the active icon's box; slides, squashes, stretches
        └── button.tab × 5   icon only, 24px, aria-label carries the name
```

Sheets, the toast and the tooltip remain `position: fixed`; they are overlays
that do not participate in the shell, and they behave.


---

## Body map

The silhouette is a gauge, not a picture. Hand-authored inline SVG in a
200 × 410 box, about 3 KB, no assets. Anatomical left renders on screen right.

- **Outline** hairline `--hair`; head drawn but never filled, because no
  measurement covers it.
- **Fill** is the datum: a clip-path per region with a rect moved by
  `translateY`. Transform only — never animate height.
- **Scale** at the left edge, ticks at 0/25/50/75/100, figures in Readout.
- **Readouts** sit at each region's own waterline, on the side that region is
  on, spaced to a 12px minimum so two waterlines never collide. The leader is
  an elbowed dashed polyline — give it `fill:none`, or it paints a filled
  triangle across the card.
- **Colour follows the entity**: fat `--signal`, muscle `--ember`, water a
  teal `#19B6A8`. The teal still needs the colour-blind validation the chart
  pair had; until then it is provisional.
- **Motion** is one moment: fills rise from empty on open, staggered 45ms
  bottom-up. Respects `prefers-reduced-motion`.
- **Touch targets** are invisible 44px rects over each region. The arms are far
  too thin to hit otherwise.
- **No good/bad colour on deltas.** The sign carries direction (D44).

Articulation is a midline and two knee creases only. Paired chest curves and a
trapezius arc were both tried and both read as clothing — a V-neck and a hood.

## The Today hero

Fat mass, set in the 46px display size, with its change since the first scan
beneath it. The 180° ticked dial that used to sit behind it is gone (D48) and
`gauge()` has been removed from `js/charts.js`; recover it from git if a dial
is ever genuinely the right form.

**The composition strip** is a 10px rounded track. The fill is fat as a
percentage of bodyweight, in a left-to-right `--signal` gradient; the notch is
a 2px `--bone` rule at 50% opacity marking the body-fat goal, and it sits
inside the fill while the goal is still ahead. Width animates over 620ms on
the same curve as the body map's fills, and not at all under
`prefers-reduced-motion`.

The strip is deliberately not a gauge. A gauge claims a destination and a
distance travelled; this claims only a proportion, which is what a single scan
can actually support.

## The app shell and the bottom inset

`body` is `position: fixed; inset: 0`, a flex column of header / `main` /
`.tabdock`. Only `main` scrolls. Do not size the body with `vh`, `dvh` or `svh`:
installed on the Home Screen those resolve short by the status-bar inset (D53).

The dock's bottom padding is `--dockpad: max(calc(var(--sab) - 10px), 10px)`,
so the island sits 24pt above the screen edge when installed and 10px in
Safari. Anything else that needs to sit above the island — the toast does —
reads `--dockpad` rather than `--sab`, so the two cannot drift apart.
