import { db, save, upsertScans, deleteScan } from './store.js';
import { parseBoditraxCsv } from './boditrax.js';
import { bodyMapCard, hasSegments, REGIONS, COLOR } from './bodymap.js';
import * as C from './calc.js';
import { num, n, signed, esc, ICON, sheet, closeSheet, toast, confirmSheet } from './ui.js';
import { lineChart, dataTable } from './charts.js';

const FIELDS = [
  ['weightKg', 'Weight', 'kg', 0.1],
  ['bodyFatPct', 'Body fat', '%', 0.1],
  ['fatMassKg', 'Fat mass', 'kg', 0.1],
  ['muscleMassKg', 'Muscle mass', 'kg', 0.1],
  ['waterPct', 'Total body water', '%', 0.1],
  ['visceralFat', 'Visceral fat', '', 1],
  ['bmr', 'BMR', 'kcal', 1],
  ['metabolicAge', 'Metabolic age', 'years', 1],
  ['boneMassKg', 'Bone mass', 'kg', 0.1]
];

// which scan the map is showing, and how
const bm = { metric: 'fat', mode: 'share', sel: null, scanId: null };

const mapped = () => db.scans.filter(hasSegments).sort((a, b) => a.scanId < b.scanId ? -1 : 1);

function bodyMapSection() {
  const list = mapped();
  if (!list.length) return '';
  let i = list.findIndex(x => x.scanId === bm.scanId);
  if (i < 0) i = list.length - 1;
  const s = list[i], prev = i > 0 ? list[i - 1] : null;
  return '<div class="row between" style="align-items:center;margin-top:4px">' +
      '<div class="sec-h" style="margin:0">Body map</div>' +
      '<div class="bm-step">' +
        '<button data-act="bm-prev"' + (i === 0 ? ' disabled' : '') + ' aria-label="Earlier scan">\u2039</button>' +
        '<span class="small muted" style="min-width:94px;text-align:center">' + C.prettyDate(s.date) + '</span>' +
        '<button data-act="bm-next"' + (i === list.length - 1 ? ' disabled' : '') + ' aria-label="Later scan">\u203a</button>' +
      '</div></div>' +
    bodyMapCard(s, prev, bm);
}

function importCard() {
  const n = db.scans.filter(x => x.source === 'boditrax-csv').length;
  return '<div class="card">' +
    '<div class="row between"><div><div class="sec-h" style="margin:0">Import from Boditrax</div>' +
      '<div class="small muted">' + (n ? n + ' scan' + (n === 1 ? '' : 's') + ' imported so far'
                                       : 'Export your account from the Boditrax app') + '</div></div>' +
      '<button class="btn sm" data-act="import-csv">Choose file</button></div>' +
    '<div class="tiny dim" style="margin-top:8px">Pick the full account export exactly as it downloads. ' +
      'Nothing needs trimming, scans you already have are recognised, and the login records it contains ' +
      'are discarded without being stored.</div>' +
  '</div>';
}

// Numbers the scan carries that are not part of the readout above: BMI, which
// is derived rather than read, and the four indices Boditrax reports without a
// unit. They are grouped apart because none of them drives a target -- they are
// context, not evidence, and mixing them into the main list would imply they do.
// `want` says which direction is the welcome one -- 'up', 'down', or 'none' for a
// number that is neither good nor bad to move. The colour follows from the sign.
function alsoRow(label, value, dp, unit, delta, want, note) {
  if (value == null) return '';
  // hide a delta that would print as zero, rather than one that is near zero:
  // the old threshold let 0.0499 through and it rendered as "+0.0".
  const show = delta != null && Math.round(delta * (dp === 0 ? 1 : 10)) !== 0;
  const cls = want === 'none' ? 'flat'
    : (delta > 0) === (want === 'up') ? 'down' : 'up';
  return '<div class="row between" style="margin-bottom:7px">' +
    '<span class="small muted">' + label + '</span>' +
    '<span><span class="num">' + n(value, dp) + '</span>' +
    (unit ? ' <span class="tiny dim">' + unit + '</span>' : '') +
    (show ? ' <span class="delta ' + cls + '">' + signed(delta, dp) + '</span>' : '') +
    '</span></div>' +
    (note ? '<div class="tiny dim" style="margin:-3px 0 8px">' + note + '</div>' : '');
}

function alsoMeasured(s, prev) {
  const bmiNow = C.bmiOf(s.weightKg), bmiPrev = prev ? C.bmiOf(prev.weightKg) : null;
  // a hand-entered scan has no fat-free mass field, so fall back to the subtraction
  const ffm = x => x == null ? null
    : x.leanMassKg != null ? x.leanMassKg
    : x.weightKg != null && x.fatMassKg != null ? Math.round((x.weightKg - x.fatMassKg) * 10) / 10
    : null;
  const leanNow = ffm(s), leanPrev = ffm(prev);
  const sc = s.scores || {}, pc = (prev && prev.scores) || {};
  const pa = s.phaseAngle || {}, limbs = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg']
    .map(k => pa[k]).filter(v => v != null);
  const paAvg = limbs.length ? limbs.reduce((a, b) => a + b, 0) / limbs.length : null;
  const pp = (prev && prev.phaseAngle) || {};
  const pLimbs = ['leftArm', 'rightArm', 'leftLeg', 'rightLeg'].map(k => pp[k]).filter(v => v != null);
  const paPrev = pLimbs.length ? pLimbs.reduce((a, b) => a + b, 0) / pLimbs.length : null;

  const rows =
    alsoRow('BMI', bmiNow, 1, '', bmiPrev != null && bmiNow != null ? bmiNow - bmiPrev : null, 'none',
            'Weight over height squared. It cannot tell muscle from fat, so it is here for reference only.') +
    alsoRow('Fat-free mass', leanNow, 1, 'kg',
            leanPrev != null && leanNow != null ? leanNow - leanPrev : null, 'up',
            'Everything that is not fat. The long goal is worked out from this.') +
    alsoRow('Boditrax score', sc.boditrax, 0, '',
            pc.boditrax != null && sc.boditrax != null ? sc.boditrax - pc.boditrax : null, 'up') +
    alsoRow('Leg muscle score', sc.legMuscle, 0, '',
            pc.legMuscle != null && sc.legMuscle != null ? sc.legMuscle - pc.legMuscle : null, 'up') +
    alsoRow('Phase angle', paAvg, 1, '\u00b0',
            paPrev != null && paAvg != null ? paAvg - paPrev : null, 'up',
            limbs.length === 4
              ? 'Arms ' + n(pa.leftArm, 1) + '/' + n(pa.rightArm, 1) +
                ', legs ' + n(pa.leftLeg, 1) + '/' + n(pa.rightLeg, 1) +
                ' (left/right). Higher reads as better-hydrated, denser cells.'
              : '');

  if (!rows) return '';
  return '<div class="hr"></div><div class="small muted" style="margin-bottom:8px">Also measured</div>' + rows;
}

// The fat-mass headline used to open Today. Today now leads with the log, so
// the number the whole plan is about leads the screen that owns it instead.
// D48 records why it is fat mass and not the scale.
function fatHero() {
  const s = C.latestScan();
  if (!s || s.fatMassKg == null) return scaleHero();

  const since = C.sinceFirstScan();
  const g = C.heroGoal();                      // mid or long, chosen in Settings
  const goalPct = C.goalFatPct(g);
  const goalKg = g ? C.goalTargetWeight(g) : null;
  const due = C.scanDue();
  const bf = s.bodyFatPct;

  // the strip is a share of bodyweight, not progress towards a date: the lit
  // part is fat, the rest is everything else, and the notch is the 15% goal.
  const strip = bf == null ? '' :
    '<div class="strip" style="margin-top:18px">' +
      '<div class="strip-fill" style="width:' + Math.min(100, bf) + '%"></div>' +
      (goalPct != null
        ? '<div class="strip-mark" style="left:' + goalPct + '%"></div>' : '') +
    '</div>' +
    '<div class="row between" style="margin-top:6px">' +
      '<span class="label"><span class="num">' + n(bf, 1) + '%</span> fat</span>' +
      (goalPct != null
        ? '<span class="label">goal <span class="num">' + n(goalPct, 1) + '%</span>' +
          (goalKg ? ' \u00b7 <span class="num">' + n(goalKg, 1) + '</span> kg' : '') +
          (g && g.targetDate ? ' by ' + C.prettyDate(g.targetDate).replace(/^\w{3} /, '') : '') +
          '</span>'
        : '') +
    '</div>';

  return '<section class="readout">' +
    '<button class="hero-open" data-act="open-fat" ' +
        'aria-label="Open the fat mass breakdown">' +
      '<div class="big num">' + n(s.fatMassKg, 1) + '<span class="unit">kg</span></div>' +
      '<div class="label">fat mass <span class="chev">\u203a</span></div>' +
      (since && (since.fat != null || since.muscle != null)
        ? '<div class="label" style="margin-top:4px">' +
          [since.fat != null ? '<span class="num">' + signed(since.fat, 1) + ' kg</span> fat' : null,
           since.muscle != null ? '<span class="num">' + signed(since.muscle, 1) + ' kg</span> muscle' : null]
            .filter(Boolean).join(' \u00b7 ') + ' since ' + C.prettyDate(since.from) + '</div>'
        : '') +
    '</button>' +
    strip +
    '<div class="meta" style="margin-top:16px">' +
      '<div><div class="v num">' + n(C.currentWeight(), 1) + '</div><div class="label">scale kg</div></div>' +
      '<div><div class="v num">' + (s.muscleMassKg != null ? n(s.muscleMassKg, 1) : '\u2014') +
        '</div><div class="label">muscle kg</div></div>' +
      '<div class="grow" style="text-align:right"><div class="v num">' +
        (s.visceralFat != null ? n(s.visceralFat, 0) : '\u2014') + '</div><div class="label">visceral</div></div>' +
    '</div>' +
    '<div style="margin-top:12px"><span class="badge ' + (due.due ? 'signal' : '') + '">' +
      (due.due ? 'Scan due' : 'Next scan in ' + n(due.days, 0) + ' days') + '</span></div>' +
  '</section>';
}

// Before the first scan there is no composition to report, so the scale is all
// there is. It says so rather than dressing the number up as something better.
function scaleHero() {
  return '<section class="readout">' +
    '<div style="text-align:center;padding-top:6px">' +
      '<div class="big num">' + n(C.currentWeight(), 1) + '<span class="unit">kg</span></div>' +
      '<div class="label">scale weight</div>' +
      '<div class="label" style="margin-top:6px">No scan yet \u2014 fat and muscle are unknown.</div>' +
    '</div>' +
  '</section>';
}

// Tapping the headline opens the number rather than a form: the same fat mass,
// drawn into the body it was measured from and broken out by region. The
// silhouette is the one the body map uses, clipped as a single shape and filled
// to the fat share, so the picture and the percentage are the same statement.
// Regions the scan did not measure are listed as unmeasured, never as zero.
function fatSheet(rerender) {
  const s = C.latestScan();
  if (!s || s.fatMassKg == null) return;

  const bf = s.bodyFatPct;
  const seg = (s.segments && s.segments.fat) || null;
  const shape = REGIONS.map(r => r.d).join(' ');
  const top = 60, bot = 396;                      // the silhouette's own extent
  const y = bf == null ? bot : bot - (bot - top) * Math.min(100, bf) / 100;

  const body =
    '<div class="fatsheet">' +
      '<svg viewBox="26 54 148 348" width="104" height="244" role="img" aria-label="' +
          (bf == null ? 'Body outline' : 'Body outline filled to ' + n(bf, 1) + ' percent') + '">' +
        '<defs><clipPath id="fs-clip"><path d="' + shape + '"></path></clipPath></defs>' +
        '<path d="' + shape + '" fill="rgba(255,255,255,.11)"></path>' +
        '<g clip-path="url(#fs-clip)">' +
          '<rect x="0" y="' + y.toFixed(1) + '" width="200" height="' + (bot - y).toFixed(1) +
            '" fill="' + COLOR.fat + '"></rect>' +
        '</g>' +
      '</svg>' +
      '<div class="grow">' +
        '<div class="big num">' + n(s.fatMassKg, 1) + '<span class="unit">kg</span></div>' +
        (bf != null
          ? '<div class="label" style="margin-top:6px"><span class="num">' + n(bf, 1) +
            '%</span> of bodyweight</div>' : '') +
        (s.muscleMassKg != null
          ? '<div class="label" style="margin-top:4px"><span class="num">' +
            n(s.muscleMassKg, 1) + '</span> kg muscle alongside it</div>' : '') +
      '</div>' +
    '</div>' +
    (seg
      ? '<div class="seglist">' + REGIONS.map(r =>
          '<div class="row between"><span class="label">' + r.label + '</span>' +
          (seg[r.id] != null
            ? '<span class="v num">' + n(seg[r.id], 1) + '<span class="unit"> kg</span></span>'
            : '<span class="label dim">not measured</span>') + '</div>').join('') + '</div>'
      : '<div class="tiny dim" style="margin-top:14px">This scan carries no per-region figures, ' +
        'so there is nothing to break the total into.</div>') +
    '<div class="tiny dim" style="margin-top:14px">Measured ' + C.prettyDate(s.date) + '.</div>' +
    '<button class="btn primary block" style="margin-top:16px" data-fs="import">Import a scan</button>';

  sheet('Fat mass', body, { onMount(node) {
    node.querySelector('[data-fs="import"]').addEventListener('click', () => {
      closeSheet(); pickCsv(rerender);
    });
  } });
}

function plateauCard() {
  const p = C.plateauCheck();
  if (!p) return '';
  return '<div class="card" style="border-color:var(--hair-2)">' +
    '<div class="row between"><div class="sec-h" style="margin:0">' +
      (p.kind === 'plateau' ? 'Plateau' : 'Flat, but unverified') + '</div>' +
      '<button class="btn sm ghost" data-act="plateau-ack">Got it</button></div>' +
    '<div class="small" style="margin-top:6px">' + esc(p.text) + '</div>' +
    (p.kind === 'plateau' ? '<div class="row" style="gap:8px;margin-top:10px">' +
      '<button class="btn sm" data-act="plateau-cut">Cut 150 kcal</button>' +
      '<button class="btn sm ghost" data-act="plateau-break">Take a break</button></div>' : '') +
  '</div>';
}

function latestCard() {
  const s = C.latestScan();
  const due = C.scanDue();
  if (!s) {
    return '<div class="card"><div class="empty"><div class="t">No scan yet</div>' +
      'Enter your first Boditrax numbers and the app switches from estimates to your real figures.</div>' +
      '<button class="btn primary block" data-act="new-scan">Enter a scan</button></div>';
  }
  const prev = db.scans.filter(x => x.date < s.date).sort((a, b) => a.date < b.date ? 1 : -1)[0];
  const since = C.sinceFirstScan();
  return '<div class="card">' +
    '<div class="row between"><div><div class="sec-h" style="margin:0">Latest scan</div>' +
      '<div class="small muted">' + C.longDate(s.date) + '</div></div>' +
      '<button class="btn sm" data-act="new-scan">' + ICON.plus + ' scan</button></div>' +
    '<div class="hr"></div>' +
    FIELDS.filter(f => s[f[0]] != null).map(f => {
      const d = prev && prev[f[0]] != null ? s[f[0]] - prev[f[0]] : null;
      const good = f[0] === 'muscleMassKg' ? d > 0 : d < 0;
      return '<div class="row between" style="margin-bottom:7px">' +
        '<span class="small muted">' + f[1] + '</span>' +
        '<span><span class="num">' + n(s[f[0]], f[3] === 1 ? 0 : 1) + '</span> ' +
        '<span class="tiny dim">' + f[2] + '</span>' +
        (d != null && Math.abs(d) > 0.049 ? ' <span class="delta ' + (good ? 'down' : 'up') + '">' +
          signed(d, f[3] === 1 ? 0 : 1) + '</span>' : '') + '</span></div>';
    }).join('') +
    alsoMeasured(s, prev) +
    (since && (since.fat != null || since.muscle != null)
      ? '<div class="hr"></div><div class="small">Since ' + C.prettyDate(since.from) + ': ' +
        (since.fat != null ? '<b class="num">' + signed(since.fat, 1) + ' kg</b> fat' : '') +
        (since.muscle != null ? ' · <b class="num">' + signed(since.muscle, 1) + ' kg</b> muscle' : '') +
        (since.weight != null ? ' · <b class="num">' + signed(since.weight, 1) + ' kg</b> scale' : '') +
        '</div>' : '') +
    (due.due ? '<div class="tiny" style="margin-top:8px;color:var(--signal)">A new scan is due.</div>'
             : '<div class="tiny dim" style="margin-top:8px">Next scan in ' + due.days + ' days.</div>') +
  '</div>';
}

function goalCard(goal) {
  const target = C.goalTargetWeight(goal);
  const v = C.verdict(goal);
  const rate = C.adaptiveRate();
  const now = C.currentWeight();
  const mid = goal.kind === 'mid';
  let body = '';

  if (mid) {
    const proj = C.projectOn(goal, goal.targetDate);
    const reach = C.reachableDate(goal, target);
    body =
      '<div class="row between"><span class="small muted">Target</span><span>' +
        num(n(target, 1)) + ' kg by ' + C.longDate(goal.targetDate) + '</span></div>' +
      '<div class="row between" style="margin-top:6px"><span class="small muted">Now</span><span>' +
        num(n(now, 1)) + ' kg</span></div>' +
      '<div class="row between" style="margin-top:6px"><span class="small muted">Projected on the date</span><span>' +
        num(n(proj.kg, 1)) + ' kg' + (proj.band ? ' ± ' + n(proj.band, 1) : '') + '</span></div>' +
      (v && v.band === 'unreachable'
        ? '<div class="small" style="margin-top:10px;color:var(--bad)">Not reachable by that date.' +
          (reach ? ' At your current rate ' + n(target, 1) + ' kg arrives around <b>' +
            C.longDate(reach) + '</b>.' : '') + '</div>'
        : reach ? '<div class="small" style="margin-top:10px">On this pace you reach ' + n(target, 1) +
            ' kg around <b>' + C.longDate(reach) + '</b>.</div>' : '');
  } else {
    const gw = C.goalWeightFromBodyFat(goal.targetBodyFatPct);
    const reach = C.reachableDate(goal, gw);
    body =
      '<div class="row between"><span class="small muted">Target</span><span>' +
        num(n(goal.targetBodyFatPct, 0)) + '% body fat</span></div>' +
      '<div class="row between" style="margin-top:6px"><span class="small muted">Implied weight</span><span>' +
        num(n(gw, 1)) + ' kg</span></div>' +
      '<div class="row between" style="margin-top:6px"><span class="small muted">Lean mass' +
        (C.latestScan() ? '' : ' (estimated)') + '</span><span>' + num(n(C.leanMass(), 1)) + ' kg</span></div>' +
      (reach ? '<div class="small" style="margin-top:10px">On this pace, around <b>' +
        C.longDate(reach) + '</b>.</div>'
        : '<div class="small dim" style="margin-top:10px">Beyond a two-year horizon at this rate.</div>') +
      (C.latestScan() ? '' : '<div class="tiny dim" style="margin-top:8px">' +
        'Lean mass is estimated from height, weight and age until your first scan. Expect this number to move.</div>');
  }

  return '<div class="card">' +
    '<div class="row between"><div class="sec-h" style="margin:0">' +
      (mid ? 'Mid goal' : 'Long goal') + '</div>' +
      '<button class="btn sm ghost" data-act="edit-goal" data-id="' + goal.id + '">Edit</button></div>' +
    body +
    (mid && v ? '<div style="margin-top:10px"><span class="badge ' +
      (v.band === 'unreachable' ? 'bad' : v.band === 'aggressive' ? 'ember' : 'signal') + '">' +
      esc(v.label) + '</span></div>' : '') +
    '<div class="tiny dim" style="margin-top:10px">' +
      (rate.source === 'measured'
        ? 'Your measured rate: ' + n(rate.rate, 2) + ' kg of fat per week, from ' + rate.n + ' scans.'
        : 'Estimated rate: ' + n(rate.rate, 2) + ' kg of fat per week — ' + rate.needed +
          ' more scan' + (rate.needed === 1 ? '' : 's') + ' until this is measured from your own data.') +
    '</div>' +
    (mid && goal.phases && goal.phases.length
      ? '<div class="tiny dim" style="margin-top:4px">' + goal.phases.map(p =>
          p.label + ' ' + C.prettyDate(p.from) + '–' + C.prettyDate(p.to) + ' at ' +
          n(p.rateMultiplier * 100, 0) + '% pace').join(' · ') + '</div>'
      : '') +
  '</div>';
}

function compositionChart() {
  const scans = db.scans.slice().sort((a, b) => a.date < b.date ? -1 : 1);
  const fat = scans.filter(s => s.fatMassKg != null).map(s => ({ d: s.date, y: s.fatMassKg }));
  const mus = scans.filter(s => s.muscleMassKg != null).map(s => ({ d: s.date, y: s.muscleMassKg }));
  if (fat.length < 2 && mus.length < 2) return '';
  return '<div class="card"><div class="sec-h" style="margin:0 0 6px">Fat and muscle</div>' +
    lineChart([
      { name: 'fat', color: '#3D8BFD', points: fat },
      { name: 'muscle', color: '#E8743B', points: mus }
    ], { unit: ' kg', height: 160 }) +
    '<div class="legend" style="margin-top:6px">' +
      '<span><i style="background:#3D8BFD"></i>fat mass</span>' +
      '<span><i style="background:#E8743B"></i>muscle mass</span></div>' +
    dataTable(['Date', 'Fat kg', 'Muscle kg'], scans.map(s =>
      [s.date, s.fatMassKg == null ? '—' : n(s.fatMassKg, 1), s.muscleMassKg == null ? '—' : n(s.muscleMassKg, 1)])) +
  '</div>';
}

function historyList() {
  if (!db.scans.length) return '';
  const rows = db.scans.slice().sort((a, b) => a.date < b.date ? 1 : -1);
  return '<div class="sec-h">Scan history</div><div class="list">' + rows.map(s =>
    '<button class="item" data-act="edit-scan" data-date="' + s.date + '">' +
      '<div class="grow"><div class="t">' + C.longDate(s.date) + '</div>' +
      '<div class="s">' + [s.weightKg != null ? n(s.weightKg, 1) + ' kg' : null,
                           s.bodyFatPct != null ? n(s.bodyFatPct, 1) + '% fat' : null,
                           s.muscleMassKg != null ? n(s.muscleMassKg, 1) + ' kg muscle' : null]
        .filter(Boolean).join(' · ') + '</div></div>' +
      '<span class="chev">' + ICON.chev + '</span></button>').join('') + '</div>';
}

export default {
  title: () => 'Body',
  sub() {
    const r = C.adaptiveRate();
    return r.source === 'measured' ? 'rate measured from ' + r.n + ' scans' : 'rate still estimated';
  },
  html() {
    return '<div class="stack">' +
      plateauCard() +
      fatHero() +
      latestCard() +
      bodyMapSection() +
      importCard() +
      compositionChart() +
      db.goals.filter(g => g.status === 'active').map(goalCard).join('') +
      historyList() +
    '</div>';
  },
  act(name, node, rerender) {
    switch (name) {
      case 'import-csv': pickCsv(rerender); break;
      case 'open-fat': fatSheet(rerender); break;
      case 'bm-metric': bm.metric = node.getAttribute('data-v'); bm.sel = null; rerender(); break;
      case 'bm-mode': bm.mode = node.getAttribute('data-v'); rerender(); break;
      case 'bm-pick': {
        const id = node.getAttribute('data-id');
        bm.sel = bm.sel === id ? null : id; rerender(); break;
      }
      case 'bm-prev': case 'bm-next': {
        const list = mapped();
        let i = list.findIndex(x => x.scanId === bm.scanId);
        if (i < 0) i = list.length - 1;
        i += name === 'bm-prev' ? -1 : 1;
        if (i >= 0 && i < list.length) { bm.scanId = list[i].scanId; bm.sel = null; rerender(); }
        break;
      }
      case 'new-scan': scanForm(null, rerender); break;
      case 'edit-scan': scanForm(node.getAttribute('data-date'), rerender); break;
      case 'edit-goal': goalForm(node.getAttribute('data-id'), rerender); break;
      case 'plateau-ack':
        db.meta.lastPlateauAlertAt = C.today(); save(); rerender(); break;
      case 'plateau-cut': {
        const t = C.targets();
        db.targets.kcal = { value: t.kcal - 150, auto: false };
        db.meta.lastPlateauAlertAt = C.today(); save(); rerender();
        toast('Calorie target set to ' + (t.kcal - 150) + ' and pinned'); break;
      }
      case 'plateau-break': {
        const t = C.targets();
        db.targets.kcal = { value: Math.round(t.tdee.value / 10) * 10, auto: false };
        db.meta.lastPlateauAlertAt = C.today(); save(); rerender();
        toast('Target set to maintenance. Switch it back to automatic in Settings when the break ends.'); break;
      }
    }
  }
};

function scanForm(existingDate, rerender) {
  const s = existingDate ? db.scans.find(x => x.date === existingDate) : null;
  const d = s ? s.date : C.today();
  sheet(s ? 'Edit scan' : 'New scan',
    '<label class="field"><span>Date</span><input type="date" id="sc-date" value="' + d + '"></label>' +
    '<div class="tiny dim" style="margin:10px 0 6px">In Boditrax readout order. Leave anything blank.</div>' +
    FIELDS.map(f =>
      '<label class="field" style="margin-top:8px"><span>' + f[1] + (f[2] ? ' (' + f[2] + ')' : '') + '</span>' +
      '<input type="number" inputmode="decimal" step="' + f[3] + '" data-sc="' + f[0] + '" value="' +
      (s && s[f[0]] != null ? s[f[0]] : '') + '"></label>').join('') +
    '<button class="btn primary block" style="margin-top:16px" id="sc-save">Save scan</button>' +
    (s ? '<button class="btn block ghost danger" style="margin-top:8px" id="sc-del">Delete this scan</button>' : ''),
    { onMount(node) {
        node.querySelector('#sc-save').addEventListener('click', () => {
          const date = node.querySelector('#sc-date').value || C.today();
          const row = { date };
          node.querySelectorAll('[data-sc]').forEach(i => {
            row[i.getAttribute('data-sc')] = i.value === '' ? null : +i.value;
          });
          db.scans = db.scans.filter(x => x.date !== date && (!s || x.date !== s.date));
          db.scans.push(row);
          db.scans.sort((a, b) => a.date < b.date ? -1 : 1);
          if (row.weightKg != null) {
            db.bodyweight = db.bodyweight.filter(b => b.date !== date);
            db.bodyweight.push({ date, kg: row.weightKg });
            db.bodyweight.sort((a, b) => a.date < b.date ? -1 : 1);
          }
          save(); closeSheet(); rerender();
          toast('Scan saved — targets and projections updated');
        });
        const del = node.querySelector('#sc-del');
        if (del) del.addEventListener('click', () => {
          closeSheet();
          confirmSheet('Delete scan', 'This removes the scan from ' + C.longDate(s.date) + '.', 'Delete', () => {
            deleteScan(s.scanId || s.date + 'T00:00:00');
            rerender();
          });
        });
      } });
}

function goalForm(id, rerender) {
  const g = db.goals.find(x => x.id === id);
  if (!g) return;
  const mid = g.kind === 'mid';
  sheet(mid ? 'Mid goal' : 'Long goal',
    (mid
      ? '<label class="field"><span>Target weight (kg)</span><input type="number" inputmode="decimal" step="0.1" id="g-w" value="' +
          (g.targetWeightKg ?? '') + '"></label>' +
        '<label class="field" style="margin-top:10px"><span>Target date</span><input type="date" id="g-d" value="' +
          (g.targetDate || '') + '"></label>'
      : '<label class="field"><span>Target body fat (%)</span><input type="number" inputmode="decimal" step="0.5" id="g-bf" value="' +
          (g.targetBodyFatPct ?? '') + '"></label>' +
        '<div class="tiny dim" style="margin-top:8px">The weight this implies is worked out from your lean mass, ' +
        'so it moves as you build muscle. 15% is lean and sustainable; 12% is visibly athletic and harder to hold.</div>') +
    '<button class="btn primary block" style="margin-top:16px" id="g-save">Save goal</button>',
    { onMount(node) {
        node.querySelector('#g-save').addEventListener('click', () => {
          if (mid) {
            const w = +node.querySelector('#g-w').value;
            const d = node.querySelector('#g-d').value;
            if (w) g.targetWeightKg = w;
            if (d) g.targetDate = d;
          } else {
            const bf = +node.querySelector('#g-bf').value;
            if (bf) g.targetBodyFatPct = bf;
          }
          save(); closeSheet(); rerender(); toast('Goal updated');
        });
      } });
}


// ---- Boditrax import -------------------------------------------------------

function pickCsv(rerender) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.csv,text/csv,text/plain';
  inp.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.appendChild(inp);
  inp.addEventListener('change', () => {
    const file = inp.files && inp.files[0];
    if (!file) { inp.remove(); return; }
    const fr = new FileReader();
    fr.onerror = () => { inp.remove(); toast('That file could not be read'); };
    fr.onload = () => {
      inp.remove();
      let res;
      try { res = parseBoditraxCsv(String(fr.result)); }
      catch (e) { console.error(e); toast('That does not look like a Boditrax export'); return; }
      if (!res.scans.length && !res.rejected.length) {
        toast('No scans found in that file'); return;
      }
      previewSheet(res, rerender);
    };
    fr.readAsText(file);
  });
  inp.click();
}

function previewSheet(res, rerender) {
  const known = new Set(db.scans.map(x => x.scanId));
  const dropped = new Set(db.dismissedScans || []);
  const fresh = res.scans.filter(x => !known.has(x.scanId) && !dropped.has(x.scanId));
  const again = res.scans.filter(x => known.has(x.scanId));

  const list = fresh.length
    ? '<div class="list" style="margin-top:10px">' + fresh.map(x =>
        '<div class="item"><div class="grow"><div class="t">' + C.longDate(x.date) + '</div>' +
        '<div class="s">' + [x.weightKg != null ? n(x.weightKg, 1) + ' kg' : null,
                             x.fatMassKg != null ? n(x.fatMassKg, 1) + ' kg fat' : null,
                             x.muscleMassKg != null ? n(x.muscleMassKg, 1) + ' kg muscle' : null]
          .filter(Boolean).join(' \u00b7 ') +
        (C.isPrePlan(x) ? ' \u00b7 before the program' : '') + '</div></div></div>').join('') + '</div>'
    : '<div class="tiny dim" style="margin-top:10px">Nothing new in this file \u2014 every scan in it is ' +
      'already stored. Importing it again changes nothing.</div>';

  const bad = res.rejected.length
    ? '<div class="tiny" style="margin-top:10px;color:var(--bad)">Skipped: ' +
      res.rejected.map(r => C.prettyDate(r.date) + ' (' + esc(r.reason) + ')').join('; ') + '</div>'
    : '';

  sheet('Import scans',
    '<div class="small">' + res.scans.length + ' scan' + (res.scans.length === 1 ? '' : 's') +
      ' in the file \u00b7 ' + again.length + ' already known \u00b7 <b>' + fresh.length + ' new</b></div>' +
    list + bad +
    (fresh.length ? '<button class="btn primary block" style="margin-top:16px" id="imp-go">' +
        'Import ' + fresh.length + ' scan' + (fresh.length === 1 ? '' : 's') + '</button>' : '') +
    '<button class="btn block ghost" style="margin-top:8px" id="imp-no">Close</button>',
    { onMount(node) {
        const no = node.querySelector('#imp-no');
        if (no) no.addEventListener('click', closeSheet);
        const go = node.querySelector('#imp-go');
        if (!go) return;
        go.addEventListener('click', () => {
          const out = upsertScans(res.scans);
          const p = res.profile || {};
          if (p.heightCm) db.profile.heightCm = p.heightCm;
          if (p.sex) db.profile.sex = p.sex;
          if (p.dob) {
            db.profile.dob = p.dob;
            db.profile.age = ageFrom(p.dob);        // keep Mifflin honest without maintenance
          }
          save();
          closeSheet(); rerender();
          toast(out.added.length + ' scan' + (out.added.length === 1 ? '' : 's') +
                ' imported \u2014 targets and projections updated');
        });
      } });
}

function ageFrom(dob) {
  const t = C.today();
  let a = +t.slice(0, 4) - +dob.slice(0, 4);
  if (t.slice(5) < dob.slice(5)) a--;
  return a;
}
