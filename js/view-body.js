import { db, save } from './store.js';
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
      latestCard() +
      compositionChart() +
      db.goals.filter(g => g.status === 'active').map(goalCard).join('') +
      historyList() +
    '</div>';
  },
  act(name, node, rerender) {
    switch (name) {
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
            db.scans = db.scans.filter(x => x.date !== s.date);
            save(); rerender();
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
