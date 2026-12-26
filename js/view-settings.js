import { db, save, saveNow, exportJSON, replaceAll, resetAll } from './store.js';
import * as C from './calc.js';
import { num, n, esc, ICON, sheet, closeSheet, toast, confirmSheet } from './ui.js';
import { newFood } from './view-food.js';

const DOW = [['6', 'Sat'], ['0', 'Sun'], ['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri']];

function profileCard() {
  const p = db.profile;
  return ( '<div class="grid2">' +
    field('Age', 'number', 'p.age', p.age) +
    sel('Sex', 'p.sex', p.sex, [['male', 'male'], ['female', 'female']]) +
    field('Height (cm)', 'number', 'p.heightCm', p.heightCm) +
    field('Start weight (kg)', 'number', 'p.startWeightKg', p.startWeightKg, 0.1) +
    field('Programme start', 'date', 'p.programStartDate', p.programStartDate) +
    sel('Activity', 'p.activityMultiplier', p.activityMultiplier || '', [
      ['', 'from my steps'], [1.35, 'sedentary 1.35'], [1.45, 'light 1.45'],
      [1.55, 'moderate 1.55'], [1.65, 'high 1.65']]) +
  '</div>' +
  '<div class="tiny dim" style="margin-top:8px">Current weight comes from your weight log and scans, not from here. ' +
    'Start weight is only the fallback before you log anything.</div>');
}

function scheduleCard() {
  const set = new Set(db.schedule.gymDays);
  return (
    '<div class="chips">' + DOW.map(d =>
      '<button class="chip' + (set.has(+d[0]) ? ' on' : '') + '" data-act="toggle-day" data-d="' + d[0] + '">' +
      d[1] + '</button>').join('') + '</div>' +
    '<div class="tiny dim" style="margin-top:10px">' +
      db.schedule.gymDays.length + ' gym days a week. Changing this does not re-score past weeks — ' +
      'history stays judged against the schedule you had at the time.</div>' +
    '<div class="hr"></div>' +
    '<div class="small muted">Rotation: ' + db.schedule.rotation.join(' → ') + '</div>');
}

function membershipCard() {
  const m = db.membership;
  return ( '<div class="grid2">' +
    field('Paid', 'number', 'm.paid', m.paid) +
    field('Currency', 'text', 'm.currency', m.currency) +
    field('Starts', 'date', 'm.startDate', m.startDate) +
    field('Ends', 'date', 'm.endDate', m.endDate) +
    field('Visits before the app', 'number', 'm.visitsBeforeApp', m.visitsBeforeApp) +
  '</div>');
}

function targetsCard() {
  const t = C.targets();
  const row = (key, label, value, unit) => {
    const cfg = db.targets[key];
    return '<div class="row between" style="margin-bottom:10px">' +
      '<div class="grow"><div class="small">' + label + '</div>' +
        '<div class="tiny dim">' + (cfg.auto ? 'automatic' : 'pinned by you') + '</div></div>' +
      '<input class="num" type="number" inputmode="decimal" style="width:92px;padding:8px;text-align:right;' +
        'background:var(--g-900);border:1px solid var(--hair-2);border-radius:9px"' +
        (cfg.auto ? ' disabled' : '') + ' data-t="' + key + '" value="' + value + '">' +
      '<span class="tiny dim" style="width:34px">' + unit + '</span>' +
      '<button class="chip sm' + (cfg.auto ? ' on' : '') + '" data-act="toggle-auto" data-k="' + key + '">auto</button>' +
    '</div>';
  };
  return (
    row('kcal', 'Calories', t.kcal, 'kcal') +
    row('protein', 'Protein', t.protein, 'g') +
    row('fatFloor', 'Fat floor', t.fatFloor, 'g') +
    row('steps', 'Steps', t.steps, '') +
    '<div class="tiny dim">Automatic targets come from ' +
      (t.tdee.source === 'measured' ? 'your measured TDEE' :
       t.bmr.source === 'scan' ? 'your scan BMR and step average' : 'the formula estimate') +
      ' of ' + n(t.tdee.value, 0) + ' kcal, minus a deficit for ' + n(t.rate, 2) + ' kg of fat a week. ' +
      'Floor is ' + n(t.floor, 0) + ' kcal.</div>');
}

function todayCard() {
  const want = (db.prefs && db.prefs.heroGoal) || 'mid';
  const g = C.heroGoal();
  const pct = C.goalFatPct(g), kg = g ? C.goalTargetWeight(g) : null;
  const mid = C.midGoal(), lng = C.longGoal();
  const name = o => o === 'mid'
    ? (mid && mid.targetWeightKg ? n(mid.targetWeightKg, 0) + ' kg' + (mid.targetDate ? ' by ' + C.prettyDate(mid.targetDate).replace(/^\w{3} /, '') : '') : 'mid goal')
    : (lng && lng.targetBodyFatPct != null ? n(lng.targetBodyFatPct, 0) + '% body fat' : 'long goal');
  const food = !!(db.prefs && db.prefs.showFood);
  return (
    sel('Goal marked on the strip', 'u.heroGoal', want, [
      ['mid', 'Mid \u2014 ' + name('mid')],
      ['long', 'Long \u2014 ' + name('long')]
    ]) +
    '<div class="tiny dim" style="margin-top:8px">' +
      (pct != null
        ? 'The notch sits at <span class="num">' + n(pct, 1) + '%</span> fat' +
          (kg ? ', which is what <span class="num">' + n(kg, 1) + '</span> kg means at your current lean mass' : '') + '. '
        : '') +
      'A mid goal is a weight, so its percentage moves as you build muscle. Edit either goal on the Body tab.</div>' +
    '<div class="hr"></div>' +
    '<div class="row between"><div><div class="small">Food tab</div>' +
      '<div class="tiny dim">' + (food ? 'Shown in the tab bar' : 'Hidden \u2014 nothing logged is deleted') + '</div></div>' +
      '<button class="chip sm' + (food ? ' on' : '') + '" data-act="toggle-food">' +
        (food ? 'on' : 'off') + '</button></div>');
}

function foodsCard() {
  const plan = db.mealPlan;
  const byName = (a, b) => a.name < b.name ? -1 : 1;
  const per = f => f.group ? plan.proteinG : f.unit === 'piece' ? 1 : 100;
  const row = f => {
    const k = C.macroCheck(f);
    const warn = f.check || (k && k.flagged);
    return '<div class="item"><button class="grow" style="text-align:left" data-act="edit-food" data-id="' + f.id + '">' +
      '<div class="t">' + esc(f.name) + (warn ? ' <span class="badge ember">check</span>' : '') + '</div>' +
      '<div class="s">' + n(f.kcalPerUnit * per(f), 0) + ' kcal · ' +
        n(f.proteinPerUnit * per(f), 1) + ' g protein per ' +
        (f.unit === 'piece' ? 'piece' : per(f) + ' ' + f.unit) + '</div>' +
      (warn ? '<div class="tiny" style="color:var(--ember);margin-top:2px">' +
        esc(f.check || 'Macros add up to ' + n(k.fromMacros, 0) + ' kcal per 150 g; the menu says ' + n(k.label, 0) + '.') +
        '</div>' : '') +
      '</button>' +
      '<button class="btn sm ghost" data-act="del-food" data-id="' + f.id + '" aria-label="Delete">' + ICON.trash + '</button>' +
      '</div>';
  };
  const menu = db.foods.filter(f => f.group === plan.vendor);
  const menuSec = s => menu.filter(f => f.section === s).sort(byName).map(row).join('');
  const rest = db.foods.filter(f => f.group !== plan.vendor).sort(byName);
  return (
    '<div class="small muted" style="margin-bottom:8px">' + esc(plan.vendor) + ' box</div>' +
    '<div class="grid3">' +
      field('Protein (g)', 'number', 'mp.proteinG', plan.proteinG) +
      field('Carb (g)', 'number', 'mp.carbG', plan.carbG) +
      field('Price (' + esc(plan.currency) + ')', 'number', 'mp.boxPrice', plan.boxPrice, 0.01) +
    '</div>' +
    '<div class="tiny dim" style="margin-top:6px">Applies to boxes you add from now on; boxes already bought keep their price.</div>' +
    '<div class="small muted" style="margin:16px 0 8px">Proteins</div><div class="list">' + menuSec('protein') + '</div>' +
    '<div class="small muted" style="margin:16px 0 8px">Carbs</div><div class="list">' + menuSec('carb') + '</div>' +
    '<div class="small muted" style="margin:16px 0 8px">Other foods</div>' +
    '<div class="list">' + rest.map(row).join('') + '</div>' +
    '<button class="btn block ghost" style="margin-top:10px" data-act="new-food">' + ICON.plus + ' food</button>');
}

function dataCard() {
  const last = db.meta.lastBackupAt;
  return (
    '<div class="small muted" style="margin-bottom:10px">Everything lives on this device only. ' +
      'Deleting the app from your home screen deletes the data with it.</div>' +
    '<div class="row" style="gap:8px">' +
      '<button class="btn sm" data-act="export">Export backup</button>' +
      '<button class="btn sm ghost" data-act="import">Import</button>' +
    '</div>' +
    '<div class="tiny dim" style="margin-top:8px">' +
      (last ? 'Last backup ' + C.longDate(last) + '.' : 'Never backed up.') +
      (C.backupDue() ? ' A backup is due.' : '') + '</div>' +
    '<div class="hr"></div>' +
    '<button class="btn block ghost danger" data-act="reset">Erase everything</button>');
}

function aboutCard() {
  const scans = db.scans.length, sessions = db.sessions.length;
  return (
    '<div class="small muted">GymApp · built for one person, one phone.</div>' +
    '<div class="tiny dim" style="margin-top:6px">' + sessions + ' sessions · ' + scans + ' scans · ' +
      db.attendance.length + ' logged days · schema v' + db.schema + '</div>' +
    '<div class="tiny dim" style="margin-top:4px">Build ' + (window.__build || '\u2014') +
      ' · updates install themselves when the app returns to the foreground.</div>' +
    '<button class="btn sm ghost block" style="margin-top:12px" data-act="force-update">' +
      'Reinstall the latest version</button>' +
    '<div class="tiny dim" style="margin-top:6px">Throws away every cached file and fetches the app ' +
      'again. Your data is stored separately and is not touched.</div>');
}


const field = (label, type, key, value, step) =>
  '<label class="field"><span>' + label + '</span><input type="' + type + '"' +
  (type === 'number' ? ' inputmode="decimal" step="' + (step || 1) + '"' : '') +
  ' data-k="' + key + '" value="' + esc(value == null ? '' : value) + '"></label>';
const sel = (label, key, value, opts) =>
  '<label class="field"><span>' + label + '</span><select data-k="' + key + '">' +
  opts.map(o => '<option value="' + o[0] + '"' + (String(value) === String(o[0]) ? ' selected' : '') + '>' +
    o[1] + '</option>').join('') + '</select></label>';

// ---- the grid --------------------------------------------------------------
// Settings used to be one long scroll of cards. It is now eight tiles on one
// screen, each showing the value it controls, each opening on its own. Nothing
// is below the fold, so nothing is found by scrolling past something else.
const GROUPS = [
  ['you',        'You',        'user',  () => db.profile.heightCm + ' cm',       profileCard],
  ['schedule',   'Schedule',   'cal',   () => db.schedule.gymDays.length + ' days', scheduleCard],
  ['targets',    'Targets',    'bolt',  () => n(C.targets().kcal, 0) + ' kcal', targetsCard],
  ['screens',    'Screens',    'screen',() => (db.prefs.showFood ? 'Food on' : 'Food off'), todayCard],
  ['foods',      'Foods',      'list',  () => db.foods.length + ' items',        foodsCard],
  ['data',       'Backup',     'down',  () => db.meta.lastBackupAt
                                            ? C.prettyDate(db.meta.lastBackupAt) : 'none yet', dataCard],
  ['membership', 'Membership', 'card',  () => n(C.membership().left, 0) + ' days', membershipCard],
  ['about',      'About',      'info',  () => window.__build || 'dev',           aboutCard]
];

const GI = {
  user:  '<circle cx="12" cy="8" r="3.4"></circle><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"></path>',
  cal:   '<rect x="3" y="5" width="18" height="16" rx="3"></rect><path d="M8 3v4M16 3v4M3 10h18"></path>',
  bolt:  '<path d="M3 12h4l2.5 7 5-14L17 12h4"></path>',
  screen:'<rect x="4" y="3" width="16" height="18" rx="3"></rect><path d="M9 8h6M9 12h6M9 16h3"></path>',
  list:  '<path d="M4 7h16M4 12h16M4 17h10"></path>',
  down:  '<path d="M12 3v12M8 11l4 4 4-4M4 19h16"></path>',
  card:  '<path d="M4 6h16v12H4z"></path><path d="M8 10h8M8 14h5"></path>',
  info:  '<circle cx="12" cy="9"></circle><circle cx="12" cy="12" r="9"></circle><path d="M12 11v6M12 7.5v.5"></path>'
};
const gicon = k => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="1.8" aria-hidden="true">' + (GI[k] || '') + '</svg>';

function grid() {
  return '<div class="setgrid">' + GROUPS.map(g =>
    '<button class="settile" data-act="open-group" data-g="' + g[0] + '">' +
      gicon(g[2]) +
      '<span class="t">' + esc(g[1]) + '</span>' +
      '<span class="s">' + esc(String(g[3]())) + '</span>' +
    '</button>').join('') + '</div>';
}

// The two switches worth having in reach, rather than inside a sheet.
function quick() {
  const food = !!db.prefs.showFood;
  const g = C.heroGoal();
  return '<div class="sec-h">Quick</div>' +
    '<div class="card flat"><div class="row between">' +
      '<div><div class="small">Food tab</div>' +
      '<div class="tiny dim">' + (food ? 'Shown' : 'Hidden \u2014 nothing logged is deleted') + '</div></div>' +
      '<button class="chip sm' + (food ? ' on' : '') + '" data-act="toggle-food">' +
        (food ? 'on' : 'off') + '</button></div></div>' +
    '<div class="card flat"><div class="row between">' +
      '<div><div class="small">Goal on the strip</div>' +
      '<div class="tiny dim">' + (g ? esc(g.kind === 'mid' ? 'Mid' : 'Long') + ' \u00b7 ' +
        (g.targetWeightKg != null ? n(g.targetWeightKg, 0) + ' kg' : n(g.targetBodyFatPct, 0) + '% fat')
        : 'no goal') + '</div></div>' +
      '<button class="chip sm" data-act="swap-goal">Change</button></div></div>';
}

// Inputs live in the panel on first paint and in a sheet afterwards, so the
// change handler is attached per container rather than once to the root.
function wireFields(node) {
  node.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.k) {
      const [grp, prop] = t.dataset.k.split('.');
      const target = grp === 'p' ? db.profile : grp === 'm' ? db.membership
                   : grp === 'u' ? db.prefs : grp === 'mp' ? db.mealPlan : null;
      if (!target) return;
      let v = t.value;
      if (t.type === 'number' || prop === 'activityMultiplier') v = v === '' ? null : +v;
      target[prop] = v;
      save();
      if (grp === 'u') document.dispatchEvent(new CustomEvent('gymapp:render'));
    } else if (t.dataset.t) {
      db.targets[t.dataset.t].value = +t.value;
      save();
    }
  });
}

function openGroup(id, rerender) {
  const g = GROUPS.find(x => x[0] === id);
  if (!g) return;
  sheet(g[1], g[4](), { onMount: wireFields, onClose: rerender });
}

export default {
  title: () => 'Settings',
  sub: () => '',
  html() {
    return '<div class="stack">' + grid() + quick() +
      '<button class="btn block ghost danger" data-act="reset">Erase everything</button>' +
      '<div class="tiny dim" style="text-align:center">Your data never leaves this phone.</div>' +
    '</div>';
  },
  mount(root) { wireFields(root); },

  act(name, node, rerender) {
    switch (name) {
      // The escape hatch for a cache that will not let go: drop every cached
      // file and the worker holding them, then reload from the network. Only
      // the app's own files live in there -- the data is in localStorage.
      case 'force-update':
        toast('Fetching the latest version\u2026');
        Promise.all([
          window.caches ? caches.keys().then(ks => Promise.all(ks.map(k => caches.delete(k)))) : null,
          navigator.serviceWorker
            ? navigator.serviceWorker.getRegistrations().then(rs => Promise.all(rs.map(r => r.unregister())))
            : null
        ]).catch(() => {}).then(() => location.reload(true));
        break;
      case 'open-group': openGroup(node.getAttribute('data-g'), rerender); break;
      case 'swap-goal':
        db.prefs.heroGoal = db.prefs.heroGoal === 'long' ? 'mid' : 'long';
        save(); rerender();
        toast('Strip now marks the ' + (db.prefs.heroGoal === 'long' ? 'long' : 'mid') + ' goal');
        break;
      case 'toggle-food':
        db.prefs.showFood = !db.prefs.showFood;
        save(); rerender();
        toast(db.prefs.showFood ? 'Food tab shown' : 'Food tab hidden');
        break;
      case 'toggle-day': {
        const d = +node.getAttribute('data-d');
        const set = new Set(db.schedule.gymDays);
        set.has(d) ? set.delete(d) : set.add(d);
        db.schedule.gymDays = [...set].sort();
        const h = db.schedule.history;
        if (h.length && h[h.length - 1].from === C.today()) h[h.length - 1].gymDays = db.schedule.gymDays;
        else h.push({ from: C.today(), gymDays: db.schedule.gymDays.slice() });
        save(); rerender(); break;
      }
      case 'toggle-auto': {
        const k = node.getAttribute('data-k');
        const cfg = db.targets[k];
        if (cfg.auto) { cfg.auto = false; cfg.value = C.targets()[k === 'fatFloor' ? 'fatFloor' : k]; }
        else cfg.auto = true;
        save(); rerender(); break;
      }
      case 'new-food': newFood(false, rerender); break;
      case 'edit-food': {
        const f = db.foods.find(x => x.id === node.getAttribute('data-id'));
        if (f) newFood(false, rerender, f);
        break;
      }
      case 'del-food': {
        const id = node.getAttribute('data-id');
        const used = db.meals.some(m => (m.items || []).some(i => i.foodId === id))
          || (db.boxes || []).some(b => b.proteinId === id || b.carbId === id);
        confirmSheet('Delete food', used
          ? 'This food appears in meals you have already logged. Those entries will lose their numbers.'
          : 'Remove it from your library.', 'Delete', () => {
            db.foods = db.foods.filter(f => f.id !== id); save(); rerender();
          });
        break;
      }
      case 'export': doExport(rerender); break;
      case 'import': doImport(rerender); break;
      case 'reset':
        confirmSheet('Erase everything',
          'Every session, scan, meal and setting is deleted and cannot be recovered. Export a backup first if you are unsure.',
          'Erase it all', () => { resetAll(); rerender(); toast('Everything erased'); });
        break;
    }
  }
};

async function doExport(rerender) {
  saveNow();
  const name = 'gymapp-backup-' + C.today() + '.json';
  const text = exportJSON();
  const blob = new Blob([text], { type: 'application/json' });
  db.meta.lastBackupAt = C.today(); save();
  try {
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: name });
      rerender(); return;
    }
  } catch (e) { /* fall through to download */ }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  rerender();
  toast('Backup saved');
}

function doImport(rerender) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', () => {
    const f = input.files && input.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      let doc;
      try { doc = JSON.parse(r.result); }
      catch { toast('That file is not readable JSON'); return; }
      if (!doc || typeof doc !== 'object' || !('profile' in doc) || !('schema' in doc)) {
        toast('That does not look like a GymApp backup'); return;
      }
      confirmSheet('Replace everything?',
        'Importing replaces all data now on this device with the contents of that file.',
        'Replace', () => {
          replaceAll(doc); C.rebuildBests(); rerender(); toast('Backup restored');
        });
    };
    r.readAsText(f);
  });
  input.click();
}
