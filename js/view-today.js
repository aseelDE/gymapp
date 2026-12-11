import { db, setAttendance, save, REASONS } from './store.js';
import * as C from './calc.js';
import { num, n, kg, esc, ICON, sheet, closeSheet, toast } from './ui.js';
import { gauge } from './charts.js';
import { TEMPLATES } from './store.js';

function goalStartWeight(goal) {
  return C.trendAt(goal.startDate) || db.profile.startWeightKg;
}

function readout() {
  const goal = C.midGoal();
  if (!goal) return '';
  const target = C.goalTargetWeight(goal);
  const start = goalStartWeight(goal);
  const now = C.currentWeight();
  const togo = now - target;
  const pct = start > target ? Math.max(0, Math.min(1, (start - now) / (start - target))) : 0;
  const days = C.diffDays(C.today(), goal.targetDate);
  const proj = C.projectOn(goal, goal.targetDate);
  const v = C.verdict(goal);

  return '<section class="readout">' +
    gauge(pct) +
    '<div style="text-align:center;margin-top:-54px">' +
      (togo > 0
        ? '<div class="big num">' + n(togo, 1) + '<span class="unit">kg</span></div><div class="label">to go</div>'
        : '<div class="big num">' + n(target, 0) + '<span class="unit">kg</span></div><div class="label">target reached</div>') +
    '</div>' +
    '<div class="meta" style="margin-top:18px">' +
      '<div><div class="v num">' + n(days, 0) + '</div><div class="label">days left</div></div>' +
      '<div><div class="v">' + C.longDate(goal.targetDate).replace(' 2027', '') + '</div><div class="label">target date</div></div>' +
      '<div class="grow" style="text-align:right"><div class="v num">' + n(proj.kg, 1) + ' kg</div>' +
        '<div class="label">projected' + (proj.band ? ' ±' + n(proj.band, 1) : '') + '</div></div>' +
    '</div>' +
    (v ? '<div style="margin-top:12px"><span class="badge ' +
        (v.band === 'unreachable' ? 'bad' : v.band === 'aggressive' ? 'ember' : 'signal') + '">' +
        esc(v.label) + (v.pct ? ', needs ' + n(v.pct, 2) + '% a week' : '') + '</span></div>' : '') +
  '</section>';
}

function tiles() {
  const w = C.weekAttendance();
  const m = C.membership();
  const st = C.gymStreak();
  return '<div class="tiles">' +
    tile('This week', num(w.went) + '<small> / ' + w.planned + '</small>') +
    tile('Gym streak', num(st) + '<small> ' + (st === 1 ? 'day' : 'days') + '</small>') +
    tile('Cost per visit', num(n(m.perVisit, 0)) + '<small> ' + m.currency + '</small>') +
    tile('Membership', num(n(m.left, 0)) + '<small> days left</small>') +
  '</div>';
}
const tile = (k, v) => '<div class="tile"><div class="k">' + esc(k) + '</div><div class="v">' + v + '</div></div>';

function nextUp() {
  const type = C.nextSessionType();
  const list = (TEMPLATES[type] || []).slice(0, 3).join(', ');
  return '<button class="card" style="width:100%;text-align:left" data-act="go-workout">' +
    '<div class="row between"><div class="grow">' +
      '<div class="small muted">Next in the rotation</div>' +
      '<div style="font-size:19px;font-weight:650;margin-top:2px">' + esc(type) + '</div>' +
      '<div class="small dim ellip" style="margin-top:3px">' + esc(list) + '</div>' +
    '</div><span class="chev">' + ICON.chev + '</span></div></button>';
}

function actions(date) {
  const row = db.attendance.find(a => a.date === date);
  if (row) {
    const label = row.status === 'went' ? 'Logged — you went'
      : row.status === 'missed' ? db.prefs.missedLabel + (row.reason ? ' · ' + row.reason : '')
      : 'Rest day';
    return '<div class="logged"><span class="dot ' + row.status + '"></span>' +
      '<span class="grow">' + esc(label) + '</span>' +
      '<button class="btn sm ghost" data-act="undo-attendance">Undo</button></div>';
  }
  return '<div class="actions">' +
    '<button class="btn primary" data-act="went">I went</button>' +
    '<button class="btn" data-act="missed">I didn\'t go</button>' +
  '</div>';
}

function cards() {
  let out = '';
  const scan = C.scanDue();
  if (scan.due) {
    out += '<button class="card flat" style="width:100%;text-align:left" data-act="go-body">' +
      '<div class="row"><span class="dot" style="background:var(--signal)"></span>' +
      '<span class="grow">' + (scan.since == null ? 'First body scan — enter it to unlock your real targets'
        : 'Scan due · ' + scan.since + ' days since the last one') + '</span>' +
      '<span class="chev">' + ICON.chev + '</span></div></button>';
  } else if (scan.days <= 3) {
    out += '<div class="card flat small muted">Next scan in ' + scan.days +
      (scan.days === 1 ? ' day' : ' days') + '</div>';
  }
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
    const rest = !C.isPlanned(date);
    return '<div class="stack">' +
      yesterdayRow() +
      readout() +
      (rest
        ? (db.attendance.find(a => a.date === date)
            ? actions(date)
            : '<div class="card flat"><div class="row between"><div>' +
              '<div style="font-size:17px;font-weight:600">Rest day</div>' +
              '<div class="small muted" style="margin-top:2px">Muscle is built on these.</div></div>' +
              '<button class="btn sm ghost" data-act="went">Log a session anyway</button>' +
              '</div></div>')
        : actions(date) + nextUp()) +
      tiles() +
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
