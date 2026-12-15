import { db, save, setAttendance, REASONS } from './store.js';
import * as C from './calc.js';
import { num, n, signed, esc, sheet, closeSheet, ICON } from './ui.js';
import { lineChart, barChart, dataTable } from './charts.js';
import { state } from './app.js';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function headline() {
  const s = C.sinceFirstScan();
  if (!s || (s.fat == null && s.muscle == null)) {
    const a = C.adherence();
    const start = db.profile.programStartDate;
    if (start > C.today()) {
      return '<div class="readout" style="padding:16px">' +
        '<div class="label">Starts ' + C.prettyDate(start) + '</div>' +
        '<div class="big num" style="font-size:38px;margin-top:4px">' +
          n(C.diffDays(C.today(), start), 0) + '<span class="unit">days</span></div>' +
        '<div class="small muted" style="margin-top:6px">Scan day. Everything here fills up from then.</div></div>';
    }
    return '<div class="readout" style="padding:16px">' +
      '<div class="label">Since ' + C.prettyDate(start) + '</div>' +
      '<div class="big num" style="font-size:38px;margin-top:4px">' + n(a.went, 0) +
        '<span class="unit">visits</span></div>' +
      '<div class="small muted" style="margin-top:6px">' +
        (a.pct == null ? 'Nothing planned yet.' : n(a.pct, 0) + '% of your planned days.') +
        ' Two scans unlock the fat and muscle headline.</div></div>';
  }
  return '<div class="readout" style="padding:16px">' +
    '<div class="label">Since ' + C.prettyDate(s.from) + '</div>' +
    '<div style="margin-top:8px;display:flex;gap:18px;flex-wrap:wrap">' +
      (s.fat != null ? stat(signed(s.fat, 1), 'kg fat', s.fat < 0) : '') +
      (s.muscle != null ? stat(signed(s.muscle, 1), 'kg muscle', s.muscle > 0) : '') +
      (s.weight != null ? stat(signed(s.weight, 1), 'kg scale', null) : '') +
    '</div></div>';
}
const stat = (v, label, good) =>
  '<div><div class="num" style="font-size:30px;font-weight:700;color:' +
  (good === null ? 'var(--bone)' : good ? 'var(--signal)' : 'var(--ember)') + '">' + v + '</div>' +
  '<div class="label">' + label + '</div></div>';

function calendar() {
  const month = state.ctx.calMonth || C.today().slice(0, 7);
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const days = new Date(y, m, 0).getDate();
  const lead = first.getDay();
  let cells = '';
  for (let i = 0; i < lead; i++) cells += '<div class="cell blank"></div>';
  const vols = db.sessions.reduce((a, s) => (a[s.date] = (a[s.date] || 0) + C.sessionVolume(s), a), {});
  const maxVol = Math.max(1, ...Object.values(vols));
  for (let d = 1; d <= days; d++) {
    const date = month + '-' + String(d).padStart(2, '0');
    const row = db.attendance.find(a => a.date === date);
    const planned = C.isPlanned(date);
    let cls = 'cell', style = '';
    if (row && row.status === 'went') {
      cls += ' went';
      const k = (vols[date] || 0) / maxVol;
      style = 'background:' + (k > 0.66 ? '#3D8BFD' : k > 0.33 ? '#2370CD' : '#1B64BE');
    } else if (row && row.status === 'missed') cls += ' missed';
    else if (date < db.profile.programStartDate) cls += ' rest';
    else if (!planned) cls += ' rest';
    else cls += ' planned';
    if (date === C.today()) cls += ' today';
    cells += '<button class="' + cls + '" style="' + style + '" data-act="cal-day" data-date="' + date + '">' + d + '</button>';
  }
  return '<div class="card">' +
    '<div class="row between" style="margin-bottom:10px">' +
      '<button class="btn sm ghost" data-act="cal-prev">‹</button>' +
      '<div style="font-weight:600">' + C.monthName(m - 1) + ' ' + y + '</div>' +
      '<button class="btn sm ghost" data-act="cal-next">›</button></div>' +
    '<div class="cal">' + DOW.map(d => '<div class="wd">' + d + '</div>').join('') + cells + '</div>' +
    '<div class="legend" style="margin-top:10px;flex-wrap:wrap;gap:10px">' +
      '<span><i style="background:#3D8BFD"></i>went</span>' +
      '<span><i style="border:1px solid var(--bad);background:transparent"></i>missed</span>' +
      '<span><i style="border:1px solid var(--hair-2);background:transparent"></i>not logged</span>' +
      '<span><i style="background:var(--g-700)"></i>rest</span></div>' +
  '</div>';
}

function weightChart() {
  const trend = C.trendSeries();
  if (trend.length < 2) return '';
  const goal = C.midGoal();
  let band = null;
  if (goal) {
    const start = C.trendAt(goal.startDate) || db.profile.startWeightKg;
    band = [];
    const total = Math.max(1, C.diffDays(goal.startDate, goal.targetDate));
    for (let i = 0; i <= total; i += 7) {
      const d = C.addDays(goal.startDate, i);
      const wk = i / 7;
      band.push({ d, lo: start - 0.010 * start * wk, hi: start - 0.005 * start * wk });
    }
  }
  return '<div class="card"><div class="sec-h" style="margin:0 0 6px">Weight trend</div>' +
    lineChart([
      { name: '', color: '#5E676F', points: trend.map(p => ({ d: p.date, y: p.raw })), raw: true },
      { name: 'trend', color: '#3D8BFD', points: trend.map(p => ({ d: p.date, y: p.kg })) }
    ], { unit: ' kg', height: 160, band }) +
    '<div class="tiny dim" style="margin-top:6px">Line is a weighted average; dots are the daily readings. ' +
      'The band is the 0.5–1.0% per week corridor.</div>' +
    dataTable(['Date', 'Raw', 'Trend'], trend.slice(-30).map(p => [p.date, n(p.raw, 1), n(p.kg, 2)])) +
  '</div>';
}

// Scans taken before the programme are drawn dashed. They are history, not
// evidence of what this block is doing -- the same reason they are kept out of
// rate learning (D40). Solid means "since the programme started".
function compositionChart() {
  const start = db.profile.programStartDate;
  const scans = db.scans.slice().sort((a, b) => a.date < b.date ? -1 : 1);
  const pick = (key, upTo) => scans
    .filter(x => x[key] != null && (upTo ? x.date <= start : x.date >= start))
    .map(x => ({ d: x.date, y: x[key] }));

  const fatPre = pick('fatMassKg', true), fatOn = pick('fatMassKg', false);
  const musPre = pick('muscleMassKg', true), musOn = pick('muscleMassKg', false);
  if (fatPre.length + fatOn.length < 2 && musPre.length + musOn.length < 2) return '';

  const anyPre = fatPre.length > 1 || musPre.length > 1;
  return '<div class="card"><div class="sec-h" style="margin:0 0 6px">Fat and muscle</div>' +
    lineChart([
      { color: '#3D8BFD', points: fatPre, dash: true },
      { color: '#E8743B', points: musPre, dash: true },
      { name: 'fat', color: '#3D8BFD', points: fatOn },
      { name: 'muscle', color: '#E8743B', points: musOn }
    ], { unit: ' kg', height: 150 }) +
    '<div class="legend" style="margin-top:6px">' +
      '<span><i style="background:#3D8BFD"></i>fat</span>' +
      '<span><i style="background:#E8743B"></i>muscle</span>' +
      (anyPre ? '<span class="dim">dashed: before the programme</span>' : '') +
    '</div>' +
  '</div>';
}

// Five weeks of gym days, newest column last. The month calendar below answers
// "what happened on the 9th"; this answers "am I turning up", which is the
// question the tile on Today opens this screen to ask.
function weekStrip() {
  const cols = [];
  for (let w = 4; w >= 0; w--) {
    const start = C.addDays(C.weekStart(C.today()), -7 * w);
    let cells = '';
    for (let i = 0; i < 7; i++) {
      const d = C.addDays(start, i);
      if (!C.isPlanned(d)) continue;
      const row = db.attendance.find(a => a.date === d);
      const cls = d > C.today() ? 'ahead'
                : row && row.status === 'went' ? 'went'
                : row && row.status === 'missed' ? 'missed' : 'none';
      cells += '<i class="' + cls + '" title="' + d + '"></i>';
    }
    cols.push('<div class="wk">' + cells + '</div>');
  }
  if (!cols.join('').includes('<i')) return '';
  return '<div class="card"><div class="sec-h" style="margin:0 0 10px">Attendance</div>' +
    '<div class="weekstrip">' + cols.join('') + '</div>' +
    '<div class="row between" style="margin-top:8px">' +
      '<span class="tiny dim">5 weeks ago</span><span class="tiny dim">this week</span></div>' +
  '</div>';
}

function weeks(count) {
  const out = [];
  let ws = C.weekStart(C.today());
  for (let i = count - 1; i >= 0; i--) out.push(C.addDays(ws, -7 * i));
  return out;
}

function sessionsChart() {
  const ws = weeks(12);
  const bars = ws.map(w => {
    const end = C.addDays(w, 6);
    const went = db.attendance.filter(a => a.status === 'went' && a.date >= w && a.date <= end).length;
    return { label: C.prettyDate(w).slice(4), value: went,
             tip: 'week of ' + C.prettyDate(w) + ': ' + went + ' visits' };
  });
  const planned = C.plannedDaysInWeek(C.weekStart(C.today()));
  return '<div class="card"><div class="sec-h" style="margin:0 0 6px">Visits per week</div>' +
    barChart(bars, { target: planned, height: 130 }) +
    '<div class="tiny dim" style="margin-top:4px">Dashed line is your ' + planned + '-day schedule.</div></div>';
}

function cardioChart() {
  const ws = weeks(12);
  const bars = ws.map(w => {
    const end = C.addDays(w, 6);
    const mins = db.sessions.filter(s => s.date >= w && s.date <= end)
      .reduce((a, s) => a + C.cardioMinutes(s), 0);
    return { label: C.prettyDate(w).slice(4), value: mins,
             tip: 'week of ' + C.prettyDate(w) + ': ' + mins + ' min' };
  });
  if (!bars.some(b => b.value)) return '';
  return '<div class="card"><div class="sec-h" style="margin:0 0 6px">Cardio minutes per week</div>' +
    barChart(bars, { height: 120, color: '#1B64BE' }) + '</div>';
}

function strength() {
  const withHistory = db.exerciseLibrary.filter(e => e.best);
  if (!withHistory.length) return '';
  const pick = state.ctx.exercise || withHistory[0].name;
  const pts = [];
  db.sessions.slice().sort((a, b) => a.date < b.date ? -1 : 1).forEach(s => {
    const ex = (s.exercises || []).find(e => (e.name || '').toLowerCase() === pick.toLowerCase());
    if (!ex) return;
    const t = C.topSet(ex.sets);
    if (t) pts.push({ d: s.date, y: C.e1rm(t.weight, t.reps) });
  });
  return '<div class="card"><div class="sec-h" style="margin:0 0 8px">Strength</div>' +
    '<div class="chips" style="margin-bottom:10px">' + withHistory.map(e =>
      '<button class="chip sm' + (e.name === pick ? ' on' : '') + '" data-act="pick-ex" data-name="' +
      esc(e.name) + '">' + esc(e.name) + '</button>').join('') + '</div>' +
    lineChart([{ name: 'est 1RM', color: '#3D8BFD', points: pts }], { unit: ' kg', height: 140 }) +
    '<div class="hr"></div><div class="sec-h" style="margin:0 0 6px">Records</div>' +
    '<table class="data"><thead><tr><th>Exercise</th><th>Best</th><th>Est 1RM</th></tr></thead><tbody>' +
    withHistory.map(e => '<tr><td>' + esc(e.name) + '</td><td class="num">' +
      n(e.best.weight, 1) + ' × ' + (e.best.weightReps || '') + '</td><td class="num">' +
      n(e.best.e1rm, 1) + '</td></tr>').join('') + '</tbody></table></div>';
}

function adherenceCard() {
  const a = C.adherence();
  if (a.went + a.missed + a.unlogged === 0) return '';
  const by = C.adherenceByWeekday();
  const rows = Object.keys(by).map(k => by[k]).filter(r => r.total >= 1);
  const worst = rows.filter(r => r.total >= 4 && r.went / r.total < 0.4)
                    .sort((x, z) => x.went / x.total - z.went / z.total)[0];
  return '<div class="card"><div class="sec-h" style="margin:0 0 6px">Adherence</div>' +
    '<div class="row between"><span class="small muted">Planned days hit</span>' +
      '<span>' + num(n(a.pct, 0)) + '%</span></div>' +
    '<div class="tiny dim" style="margin-top:4px">' + a.went + ' went · ' + a.missed + ' missed · ' +
      a.unlogged + ' never logged</div>' +
    (rows.length ? '<div class="hr"></div>' + barChart(rows.map(r => ({
        label: r.day.slice(0, 3), value: Math.round(r.went / r.total * 100),
        tip: r.day + ': ' + r.went + ' of ' + r.total
      })), { height: 110, target: 100 }) : '') +
    (worst ? '<div class="small" style="margin-top:8px;color:var(--ember)">You miss ' + worst.day +
      ' more often than you make it. That is a schedule problem, not a willpower one — consider moving it.</div>' : '') +
  '</div>';
}

function stepsChart() {
  const rows = [];
  for (let i = 13; i >= 0; i--) {
    const d = C.addDays(C.today(), -i);
    const r = db.days.find(x => x.date === d);
    rows.push({ label: DOW[C.parseDate(d).getDay()], value: (r && r.steps) || 0,
                tip: C.prettyDate(d) + ': ' + n((r && r.steps) || 0, 0) + ' steps' });
  }
  if (!rows.some(r => r.value)) return '';
  const t = C.targets();
  return '<div class="card"><div class="sec-h" style="margin:0 0 6px">Steps</div>' +
    barChart(rows, { target: t.steps, height: 120 }) +
    '<div class="tiny dim" style="margin-top:4px">Seven-day average ' +
      n(C.stepAverage(7), 0) + ' — sets your activity multiplier at ' + n(C.activityMultiplier(), 2) + '.</div></div>';
}

function membershipCard() {
  const m = C.membership();
  return '<div class="card"><div class="sec-h" style="margin:0 0 8px">Membership</div>' +
    '<div class="tiles">' +
      '<div class="tile"><div class="k">Paid</div><div class="v">' + num(n(m.paid, 0)) + '<small> ' + m.currency + '</small></div></div>' +
      '<div class="tile"><div class="k">Visits</div><div class="v">' + num(m.visits) + '</div></div>' +
      '<div class="tile"><div class="k">Cost per visit</div><div class="v">' + num(n(m.perVisit, 0)) + '<small> ' + m.currency + '</small></div></div>' +
      '<div class="tile"><div class="k">Days left</div><div class="v">' + num(m.left) + '</div></div>' +
    '</div>' +
    (m.projectedPerVisit ? '<div class="small" style="margin-top:10px">Keep your current schedule to the end of the ' +
      'membership and each visit works out at about <b class="num">' + n(m.projectedPerVisit, 0) + ' ' +
      m.currency + '</b>.</div>' : '') +
  '</div>';
}

function metabolismCard() {
  const b = C.bmr(), t = C.tdee(), m = C.measuredTdee();
  if (!m && b.source === 'formula') return '';
  return '<div class="card"><div class="sec-h" style="margin:0 0 8px">Metabolism</div>' +
    '<div class="row between"><span class="small muted">Formula BMR</span><span class="num">' + n(C.bmrFormula(), 0) + '</span></div>' +
    (b.source === 'scan' ? '<div class="row between" style="margin-top:6px"><span class="small muted">Scan BMR</span><span class="num">' + n(b.value, 0) + '</span></div>' : '') +
    (m ? '<div class="row between" style="margin-top:6px"><span class="small muted">Measured TDEE</span><span class="num">' + n(m.value, 0) + '</span></div>' : '') +
    '<div class="tiny dim" style="margin-top:8px">Using the ' +
      (t.source === 'measured' ? 'measured figure from ' + m.days + ' days of food logs'
        : t.source === 'scan' ? 'scan BMR with your step-based activity multiplier'
        : 'formula estimate') + '.</div></div>';
}

export default {
  title: () => 'Progress',
  sub: () => 'since ' + C.longDate(db.profile.programStartDate),
  html() {
    // What the Today tiles open this screen to answer comes first: what the
    // body is doing, whether the turning-up is happening, and what is getting
    // stronger. The older blocks keep their order underneath.
    return '<div class="stack">' +
      headline() + compositionChart() + weekStrip() + strength() +
      calendar() + weightChart() + sessionsChart() + cardioChart() +
      adherenceCard() + stepsChart() + membershipCard() + metabolismCard() +
    '</div>';
  },
  act(name, node, rerender) {
    const month = state.ctx.calMonth || C.today().slice(0, 7);
    switch (name) {
      case 'cal-prev': case 'cal-next': {
        const [y, m] = month.split('-').map(Number);
        const d = new Date(y, m - 1 + (name === 'cal-next' ? 1 : -1), 1);
        state.ctx.calMonth = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
        rerender(); break;
      }
      case 'pick-ex': state.ctx.exercise = node.getAttribute('data-name'); rerender(); break;
      case 'cal-day': daySheet(node.getAttribute('data-date'), rerender); break;
    }
  }
};

function daySheet(date, rerender) {
  const row = db.attendance.find(a => a.date === date);
  const sess = db.sessions.filter(s => s.date === date);
  sheet(C.longDate(date),
    '<div class="small muted" style="margin-bottom:12px">' +
      (C.isPlanned(date) ? 'A planned gym day.' : 'A rest day in your schedule.') +
      (row ? ' Logged as ' + row.status + (row.reason ? ' (' + row.reason + ')' : '') + '.' : ' Not logged.') +
    '</div>' +
    (sess.length ? '<div class="list" style="margin-bottom:12px">' + sess.map(s =>
      '<div class="item"><div class="grow"><div class="t">' + esc(s.type) + '</div><div class="s">' +
      (s.exercises || []).length + ' exercises · ' + n(C.sessionVolume(s), 0) + ' kg</div></div></div>').join('') +
      '</div>' : '') +
    '<div class="chips">' +
      '<button class="chip' + (row && row.status === 'went' ? ' on' : '') + '" data-s="went">Went</button>' +
      '<button class="chip' + (row && row.status === 'missed' ? ' on' : '') + '" data-s="missed">Missed</button>' +
      '<button class="chip' + (row && row.status === 'rest' ? ' on' : '') + '" data-s="rest">Rest</button>' +
      '<button class="chip" data-s="">Clear</button>' +
    '</div>',
    { onMount(node) {
        node.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => {
          const s = b.getAttribute('data-s');
          setAttendance(date, s === '' ? null : s);
          closeSheet(); rerender();
        }));
      } });
}
