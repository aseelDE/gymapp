import { db, save, newId, ensureExercise, setAttendance, TEMPLATES } from './store.js';
import * as C from './calc.js';
import { num, n, esc, ICON, toast, sheet, closeSheet, confirmSheet } from './ui.js';
import { state } from './app.js';

function date() { return state.ctx.date || C.today(); }
function session() {
  const list = db.sessions.filter(s => s.date === date());
  if (state.ctx.sid) return list.find(s => s.id === state.ctx.sid) || list[0] || null;
  return list[0] || null;
}

function datalists() {
  const names = db.exerciseLibrary.map(e => e.name);
  const machines = [...new Set(db.exerciseLibrary.map(e => e.lastMachine).filter(Boolean)
    .concat(db.sessions.flatMap(s => (s.exercises || []).map(e => e.machine)).filter(Boolean)))];
  return '<datalist id="dl-ex">' + names.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
         '<datalist id="dl-mc">' + machines.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>' +
         '<datalist id="dl-cardio">' + ['treadmill', 'bike', 'elliptical', 'stairmaster', 'rower']
           .map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>';
}

function picker() {
  const next = C.nextSessionType();
  return '<div class="stack">' +
    '<div class="card"><div class="sec-h" style="margin:0 0 8px">Start a session</div>' +
      '<div class="chips">' + db.schedule.sessionTypes.map(t =>
        '<button class="chip' + (t === next ? ' on' : '') + '" data-act="start" data-type="' + esc(t) + '">' +
        esc(t) + (t === next ? ' · next up' : '') + '</button>').join('') +
      '</div></div>' +
    (db.sessions.length ? history() : '<div class="card empty"><div class="t">No sessions yet</div>' +
      'Pick a day type above. Your exercises and weights carry over from then on.</div>') +
  '</div>';
}

function history() {
  const rows = db.sessions.slice().sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 12);
  return '<div class="sec-h">Recent sessions</div><div class="list">' + rows.map(s =>
    '<button class="item" data-act="open" data-sid="' + s.id + '" data-date="' + s.date + '">' +
      '<div class="grow"><div class="t">' + esc(s.type) + ' · ' + C.prettyDate(s.date) + '</div>' +
      '<div class="s">' + (s.exercises || []).length + ' exercises · ' +
        num(n(C.sessionVolume(s), 0)) + ' kg volume' +
        (C.cardioMinutes(s) ? ' · ' + C.cardioMinutes(s) + ' min cardio' : '') + '</div></div>' +
      '<span class="chev">' + ICON.chev + '</span></button>').join('') + '</div>';
}

// A set is dialled in with two steppers and committed as a chip, rather than
// typed into number fields. Mid-set, one thumb, sweaty hands: +/- is reachable
// and a keyboard is not. The draft lives here and not in the database -- an
// undialled number is not a set, and must not survive a reload as if it were.
const draft = {};

function draftFor(ex, i) {
  if (!draft[i]) {
    const done = (ex.sets || []).filter(st => st.weight != null || st.reps != null);
    const last = done[done.length - 1];
    const sug = C.overloadSuggestion(ex.name, date());
    const pick = (a, b, c) => a != null ? a : b != null ? b : c;
    draft[i] = {
      weight: pick(last && last.weight, sug.weight, 20),
      reps:   pick(last && last.reps,   sug.reps,   8)
    };
  }
  return draft[i];
}
export function clearDrafts() { for (const k of Object.keys(draft)) delete draft[k]; }

const step = (label, val, unit, act, i, dp) =>
  '<div class="stepper">' +
    '<div class="k">' + label + '</div>' +
    '<div class="row">' +
      '<button class="st" data-act="' + act + '-down" data-i="' + i + '" aria-label="Less ' + label + '">\u2212</button>' +
      '<span class="v num">' + n(val, dp) + (unit ? '<small>' + unit + '</small>' : '') + '</span>' +
      '<button class="st" data-act="' + act + '-up" data-i="' + i + '" aria-label="More ' + label + '">+</button>' +
    '</div></div>';

function exerciseBlock(ex, i) {
  const sug = C.overloadSuggestion(ex.name, date());
  const last = sug.last;
  const lastTxt = last
    ? 'last ' + C.prettyDate(last.date) + ' \u00b7 ' +
      (last.ex.sets || []).map(s => n(s.weight, 1) + '\u00d7' + s.reps).join(', ')
    : 'no history yet';
  const d = draftFor(ex, i);
  // keep each set's real index: the chip deletes by it, and a blank set left
  // by an older session is hidden rather than renumbered
  const sets = (ex.sets || []).map((st, j) => ({ st, j }))
                              .filter(o => o.st.weight != null || o.st.reps != null);

  return '<div class="card exblock" data-ex="' + i + '">' +
    '<div class="row" style="gap:8px;align-items:flex-start">' +
      '<label class="field grow"><span>Exercise</span>' +
        '<input list="dl-ex" data-f="name" data-i="' + i + '" value="' + esc(ex.name) +
        '" placeholder="type a name"></label>' +
      '<button class="btn sm ghost" data-act="del-ex" data-i="' + i + '" aria-label="Remove">' +
        ICON.trash + '</button>' +
    '</div>' +
    '<div class="tiny dim" style="margin-top:6px">' + esc(lastTxt) + '</div>' +

    '<div class="steprow">' + step('Weight', d.weight, ' kg', 'w', i, 1) +
                              step('Reps', d.reps, '', 'r', i, 0) + '</div>' +

    '<div class="setchips">' +
      sets.map((o, k) =>
        '<button class="setchip" data-act="del-set" data-i="' + i + '" data-j="' + o.j + '" ' +
          'aria-label="Remove set ' + (k + 1) + '">' +
          '<span class="num">' + n(o.st.weight, 1) + ' \u00d7 ' + (o.st.reps ?? '\u2014') +
          '</span></button>').join('') +
      '<button class="setchip add" data-act="add-set" data-i="' + i + '">+ set</button>' +
    '</div>' +
    (sets.length ? '<div class="tiny dim" style="margin-top:7px">Tap a set to remove it.</div>' : '') +

    '<div class="row between" style="margin-top:12px">' +
      '<span class="badge ' + (sug.stall ? 'bad' : 'signal') + '">' + esc(sug.text) + '</span>' +
      (sug.weight ? '<button class="btn sm ghost" data-act="use-sug" data-i="' + i + '">Use</button>' : '') +
    '</div>' +

    '<label class="field" style="margin-top:10px"><span>Machine or equipment</span>' +
      '<input list="dl-mc" data-f="machine" data-i="' + i + '" value="' + esc(ex.machine || '') +
      '" placeholder="optional"></label>' +
  '</div>';
}

function cardioBlock(c, i) {
  return '<div class="card" data-cd="' + i + '">' +
    '<div class="row" style="gap:8px">' +
      '<label class="field grow"><span>Machine</span><input list="dl-cardio" data-cf="machine" data-i="' + i + '" value="' + esc(c.machine || '') + '"></label>' +
      '<label class="field" style="width:88px"><span>minutes</span><input type="number" inputmode="numeric" data-cf="minutes" data-i="' + i + '" value="' + (c.minutes ?? '') + '"></label>' +
      '<button class="btn sm ghost" data-act="del-cardio" data-i="' + i + '">' + ICON.trash + '</button>' +
    '</div>' +
    '<div class="grid3" style="margin-top:8px">' +
      '<label class="field"><span>km</span><input type="number" inputmode="decimal" step="0.1" data-cf="distance" data-i="' + i + '" value="' + (c.distance ?? '') + '"></label>' +
      '<label class="field"><span>level</span><input type="number" inputmode="numeric" data-cf="level" data-i="' + i + '" value="' + (c.level ?? '') + '"></label>' +
      '<label class="field"><span>kcal</span><input type="number" inputmode="numeric" data-cf="kcal" data-i="' + i + '" value="' + (c.kcal ?? '') + '"></label>' +
    '</div></div>';
}

function editor(s) {
  const prs = C.prsIn(s);
  return '<div class="stack">' +
    '<div class="card flat"><div class="row between">' +
      '<div><div style="font-size:18px;font-weight:650">' + esc(s.type) + '</div>' +
      '<div class="small muted">' + C.longDate(s.date) + '</div></div>' +
      '<div class="row" style="gap:6px">' +
        '<button class="btn sm ghost" data-act="repeat">Repeat last ' + esc(s.type) + '</button>' +
      '</div></div></div>' +

    (s.exercises || []).map(exerciseBlock).join('') +
    '<button class="btn block ghost" data-act="add-ex">' + ICON.plus + ' exercise</button>' +

    '<div class="sec-h">Cardio</div>' +
    (s.cardio || []).map(cardioBlock).join('') +
    '<button class="btn block ghost" data-act="add-cardio">' + ICON.plus + ' cardio</button>' +

    '<div class="sec-h">Session</div>' +
    '<div class="card">' +
      '<div class="grid2">' +
        '<label class="field"><span>Duration (min)</span><input type="number" inputmode="numeric" data-sf="durationMin" value="' + (s.durationMin ?? '') + '"></label>' +
        '<label class="field"><span>Volume</span><input value="' + n(C.sessionVolume(s), 0) + ' kg" disabled></label>' +
      '</div>' +
      '<div class="field" style="margin-top:10px"><span>Energy afterwards</span>' +
        '<div class="chips">' + [1, 2, 3, 4, 5].map(k =>
          '<button class="chip sm' + (s.energy === k ? ' on' : '') + '" data-act="energy" data-k="' + k + '">' + k + '</button>').join('') +
        '</div></div>' +
      '<label class="field" style="margin-top:10px"><span>Notes</span>' +
        '<textarea rows="2" data-sf="notes">' + esc(s.notes || '') + '</textarea></label>' +
    '</div>' +

    (prs.length ? '<div class="card flat"><div class="sec-h" style="margin:0 0 6px">Personal records in this session</div>' +
      prs.map(p => '<div class="small">' + esc(p.name) + ' — ' +
        (p.kind === 'weight' ? 'new best weight ' + n(p.value, 1) + ' kg × ' + p.reps
          : p.kind === 'e1rm' ? 'new best estimated 1RM ' + n(p.value, 1) + ' kg'
          : 'new best volume ' + n(p.value, 0) + ' kg') + '</div>').join('') + '</div>' : '') +

    '<div class="sticky-save"><button class="btn primary block" data-act="finish">Done</button></div>' +
    '<button class="btn block ghost danger" data-act="del-session">Delete this session</button>' +
    datalists() +
  '</div>';
}

export default {
  title: () => 'Workout',
  sub() {
    const s = session();
    return s ? s.type + ' day, ' + C.prettyDate(s.date) : 'Pick a day type';
  },
  html() {
    const s = session();
    return s ? editor(s) : picker();
  },
  mount(root) {
    root.addEventListener('change', e => {
      const s = session();
      if (!s) return;
      const t = e.target;
      const i = +t.getAttribute('data-i'), j = +t.getAttribute('data-j');
      if (t.dataset.f === 'name') {
        s.exercises[i].name = t.value.trim();
        ensureExercise(t.value, s.exercises[i].machine);
      } else if (t.dataset.f === 'machine') {
        s.exercises[i].machine = t.value.trim();
        ensureExercise(s.exercises[i].name, t.value.trim());
      } else if (t.dataset.f === 'reps') {
        s.exercises[i].sets[j].reps = t.value === '' ? null : Math.max(0, +t.value);
      } else if (t.dataset.f === 'weight') {
        s.exercises[i].sets[j].weight = t.value === '' ? null : Math.max(0, +t.value);
      } else if (t.dataset.cf) {
        const v = t.value === '' ? null : (t.dataset.cf === 'machine' ? t.value.trim() : +t.value);
        s.cardio[i][t.dataset.cf] = v;
      } else if (t.dataset.sf) {
        s[t.dataset.sf] = t.dataset.sf === 'notes' ? t.value : (t.value === '' ? null : +t.value);
      } else return;
      save();
      C.rebuildBests();
    });
  },
  act(name, node, rerender) {
    const s = session();
    const i = +node.getAttribute('data-i');
    switch (name) {
      case 'start': {
        const type = node.getAttribute('data-type');
        const id = newId('s', date());
        const names = TEMPLATES[type] || [];
        const sess = {
          id, date: date(), type, durationMin: null, energy: null, notes: '',
          exercises: names.map(nm => {
            const ex = db.exerciseLibrary.find(e => e.name === nm);
            const sug = C.overloadSuggestion(nm, date());
            // the suggestion dials the steppers in (draftFor reads it); it does
            // not pre-log a set that was never performed
            return { name: nm, machine: (ex && ex.lastMachine) || '', sets: [] };
          }),
          cardio: []
        };
        db.sessions.push(sess);
        setAttendance(date(), 'went');
        state.ctx.sid = id;
        save(); rerender(); break;
      }
      case 'open':
        state.ctx = { sid: node.getAttribute('data-sid'), date: node.getAttribute('data-date') };
        rerender(); break;
      case 'add-ex':
        s.exercises.push({ name: '', machine: '', sets: [] });
        save(); rerender(); break;
      case 'del-ex':
        s.exercises.splice(i, 1); save(); rerender(); break;
      case 'w-up': case 'w-down': case 'r-up': case 'r-down': {
        const d = draftFor(s.exercises[i], i);
        if (name[0] === 'w') d.weight = Math.max(0, Math.round((d.weight + (name.endsWith('up') ? 2.5 : -2.5)) * 10) / 10);
        else d.reps = Math.max(1, d.reps + (name.endsWith('up') ? 1 : -1));
        rerender(); break;                     // a draft is not saved: see draftFor
      }
      case 'add-set': {
        const d = draftFor(s.exercises[i], i);
        s.exercises[i].sets.push({ reps: d.reps, weight: d.weight });
        save(); rerender(); break;
      }
      case 'del-set': {
        const j = +node.getAttribute('data-j');
        const gone = s.exercises[i].sets.splice(j, 1)[0];
        save(); rerender();
        toast('Set removed', { label: 'Undo', fn: () => {
          s.exercises[i].sets.splice(j, 0, gone); save(); rerender();
        } });
        break;
      }
      case 'use-sug': {
        const sug = C.overloadSuggestion(s.exercises[i].name, date());
        if (sug.weight) { draft[i] = { weight: sug.weight, reps: sug.reps }; }
        rerender(); break;
      }
      case 'add-cardio':
        s.cardio.push({ machine: 'treadmill', minutes: 22, distance: null, level: null, kcal: null });
        save(); rerender(); break;
      case 'del-cardio':
        s.cardio.splice(i, 1); save(); rerender(); break;
      case 'energy':
        s.energy = +node.getAttribute('data-k'); save(); rerender(); break;
      case 'repeat': {
        const prev = db.sessions.filter(x => x.type === s.type && x.id !== s.id)
          .sort((a, b) => a.date < b.date ? 1 : -1)[0];
        if (!prev) { toast('No previous ' + s.type + ' session yet'); break; }
        s.exercises = (prev.exercises || []).map(ex => ({
          name: ex.name, machine: ex.machine,
          sets: (ex.sets || []).map(st => ({ reps: st.reps, weight: st.weight }))
        }));
        save(); rerender(); toast('Loaded ' + C.prettyDate(prev.date)); break;
      }
      case 'del-session':
        confirmSheet('Delete session', 'This removes the whole session and its sets. The visit stays logged.',
          'Delete', () => {
            db.sessions = db.sessions.filter(x => x.id !== s.id);
            state.ctx = {}; C.rebuildBests(); save(); rerender();
          });
        break;
      case 'finish': {
        C.rebuildBests();
        const prs = C.prsIn(s);
        save();
        state.ctx = {};
        rerender();
        toast(prs.length ? prs.length + ' personal record' + (prs.length > 1 ? 's' : '') + ' in that session'
                         : 'Session saved');
        break;
      }
    }
  }
};
