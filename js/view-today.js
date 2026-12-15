import { db, setAttendance, save, REASONS } from './store.js';
import * as C from './calc.js';
import { n, signed, esc, ICON, sheet, closeSheet, toast } from './ui.js';

// The log is the first thing on the screen and the largest thing on it. Nothing
// sits above it but the one prompt for a yesterday that was never logged.
function hero(date) {
  const row = db.attendance.find(a => a.date === date);
  if (row) {
    const label = row.status === 'went' ? 'Logged \u2014 you went'
      : row.status === 'missed' ? db.prefs.missedLabel + (row.reason ? ' \u00b7 ' + row.reason : '')
      : 'Rest day';
    return '<div class="logged"><span class="dot ' + row.status + '"></span>' +
      '<span class="grow">' + esc(label) + '</span>' +
      '<button class="btn sm ghost" data-act="undo-attendance">Undo</button></div>';
  }
  if (!C.isPlanned(date)) {
    return '<div class="card flat">' +
      '<div style="font-size:17px;font-weight:600">Rest day</div>' +
      '<div class="small muted" style="margin-top:2px">Muscle is built on these.</div>' +
      '<button class="btn sm ghost block" style="margin-top:12px" data-act="went">' +
      'Log a session anyway</button></div>';
  }
  return '<button class="hero-log" data-act="went">' +
      '<span class="t">I went</span>' +
      '<span class="s">' + esc(C.nextSessionType()) + ' day \u00b7 one tap, nothing else</span>' +
    '</button>' +
    '<div class="hero-row">' +
      '<button class="btn" data-act="missed">I didn\u2019t go</button>' +
      '<button class="btn" data-act="go-workout">Log sets</button>' +
    '</div>';
}

// ---- the tiles -------------------------------------------------------------
// Each answers one question and opens the screen that owns it. A tile whose
// number cannot move yet is left out rather than shown empty.
function tileCard(to, label, inner) {
  return '<button class="sumtile" data-act="go-' + to + '">' +
    '<span class="k">' + esc(label) + '</span><span class="chev">' + ICON.chev + '</span>' +
    inner + '</button>';
}
const tileNum = (v, unit) => '<span class="v num">' + v +
  (unit ? '<small> ' + esc(unit) + '</small>' : '') + '</span>';
const tileSub = t => '<span class="s">' + t + '</span>';

function weightTile() {
  const w = C.currentWeight();
  if (w == null) return '';
  const sc = C.latestScan();
  let sub = 'no scan to compare with yet';
  if (sc && sc.weightKg != null) {
    const d = w - sc.weightKg;
    sub = (Math.round(d * 10) === 0 ? 'level with' : '<span class="num">' + signed(d, 1) + '</span> vs') +
          ' scan ' + C.prettyDate(sc.date);
  }
  return tileCard('body', 'Weight', tileNum(n(w, 1), 'kg') + tileSub(sub));
}

function goalTile() {
  const g = C.midGoal();
  if (!g) return '';
  const target = C.goalTargetWeight(g), now = C.currentWeight();
  if (target == null || now == null || !g.targetDate) return '';
  const togo = now - target;
  const days = C.diffDays(C.today(), g.targetDate);
  const start = C.trendAt(g.startDate) || db.profile.startWeightKg;
  const pct = start > target ? Math.max(0, Math.min(1, (start - now) / (start - target))) : 0;
  return tileCard('progress', 'To go',
    (togo > 0 ? tileNum(n(togo, 1), 'kg') : tileNum(n(target, 0), 'kg \u2014 there')) +
    '<span class="bar"><i style="width:' + (pct * 100).toFixed(1) + '%"></i></span>' +
    tileSub('<span class="num">' + n(days, 0) + '</span> days \u00b7 ' +
            C.longDate(g.targetDate).replace(/ \d{4}$/, '')));
}

function weekTile() {
  const w = C.weekAttendance(), td = C.today();
  let pips = '';
  for (let i = 0; i < 7; i++) {
    const d = C.addDays(w.start, i);
    if (!C.isPlanned(d)) continue;
    const row = db.attendance.find(a => a.date === d);
    const cls = row && row.status === 'went' ? 'went'
              : row && row.status === 'missed' ? 'missed'
              : d === td ? 'now' : '';
    pips += '<i class="' + cls + '"></i>';
  }
  return tileCard('progress', 'This week',
    '<span class="pips">' + pips + '</span>' +
    tileSub('<span class="num">' + w.went + '</span> of ' + w.planned + ' so far'));
}

function scanTile() {
  const d = C.scanDue(), sc = C.latestScan();
  return tileCard('body', 'Next scan',
    (d.due ? '<span class="v due">due</span>' : tileNum(n(d.days, 0), d.days === 1 ? 'day' : 'days')) +
    tileSub(sc ? 'last was ' + C.prettyDate(sc.date) : 'none recorded'));
}

function prTile() {
  let best = null;
  for (const e of db.exerciseLibrary || []) {
    const b = e.best;
    if (b && b.weight && b.weightDate && (!best || b.weightDate > best.date)) {
      best = { name: e.name, kg: b.weight, date: b.weightDate };
    }
  }
  if (!best) return '';
  return tileCard('workout', 'Last PR',
    tileNum(n(best.kg, 1), 'kg') +
    tileSub(esc(best.name) + ' \u00b7 ' + C.prettyDate(best.date)));
}

function visitTile() {
  const m = C.membership();
  if (m.perVisit == null) return '';
  return tileCard('settings', 'Per visit',
    tileNum(n(m.perVisit, 0), m.currency) +
    tileSub('<span class="num">' + n(m.left, 0) + '</span> days left'));
}

function summary() {
  const t = [weightTile(), goalTile(), weekTile(), scanTile(), prTile(), visitTile()]
    .filter(Boolean).join('');
  if (!t) return '';
  return '<div class="row between" style="align-items:baseline;margin-top:4px">' +
      '<div class="sec-h" style="margin:0">Where you are</div>' +
      '<div class="tiny dim">tap any to open</div></div>' +
    '<div class="sumgrid">' + t + '</div>';
}

function cards() {
  let out = '';
  if (C.backupDue()) {
    out += '<button class="card flat" style="width:100%;text-align:left" data-act="go-settings">' +
      '<div class="row"><span class="dot rest"></span><span class="grow small">' +
      'Back up your data — it only lives on this phone</span><span class="chev">' + ICON.chev +
      '</span></div></button>';
  }
  return out;
}

function yesterdayRow() {
  const y = C.addDays(C.today(), -1);
  if (!C.isPlanned(y)) return '';
  if (db.attendance.find(a => a.date === y)) return '';
  if (y < db.profile.programStartDate) return '';
  return '<div class="card flat" data-row="yesterday"><div class="row">' +
    '<span class="grow small">' + esc(C.dayName(y)) + ' was not logged</span>' +
    '<button class="btn sm" data-act="y-went">Went</button>' +
    '<button class="btn sm ghost" data-act="y-missed">Missed</button>' +
    '<button class="btn sm ghost" data-act="y-dismiss">' + ICON.x + '</button>' +
  '</div></div>';
}

export default {
  title: () => 'Today',
  sub() {
    const d = C.today();
    return C.longDate(d) + (C.isPlanned(d) ? '' : ' — rest day');
  },
  html() {
    const date = C.today();
    return '<div class="stack">' +
      yesterdayRow() +
      hero(date) +
      summary() +
      cards() +
    '</div>';
  },
  act(name, node, rerender) {
    const date = C.today();
    const y = C.addDays(date, -1);
    switch (name) {
      case 'went':
        setAttendance(date, 'went');
        toast('Visit logged', { label: 'Undo', fn: () => { setAttendance(date, null); rerender(); } });
        rerender(); break;
      case 'missed':
        askReason(date, rerender); break;
      case 'undo-attendance':
        setAttendance(date, null); rerender(); break;
      case 'y-went': setAttendance(y, 'went'); rerender(); break;
      case 'y-missed': askReason(y, rerender); break;
      case 'y-dismiss': node.closest('[data-row]').remove(); break;
    }
  }
};

function askReason(date, rerender) {
  setAttendance(date, 'missed');
  rerender();
  sheet('Why not today?',
    '<p class="muted small" style="margin:0 0 14px">Already recorded. A reason is optional — it is how the app finds out which day you actually struggle with.</p>' +
    '<div class="chips">' +
      REASONS.map(r => '<button class="chip" data-reason="' + esc(r) + '">' + esc(r) + '</button>').join('') +
    '</div>' +
    '<button class="btn block ghost" style="margin-top:16px" data-skip="1">Skip</button>',
    { onMount(node) {
        node.querySelectorAll('[data-reason]').forEach(b => b.addEventListener('click', () => {
          setAttendance(date, 'missed', b.getAttribute('data-reason'));
          closeSheet(); rerender();
        }));
        node.querySelector('[data-skip]').addEventListener('click', () => closeSheet());
      } });
}
