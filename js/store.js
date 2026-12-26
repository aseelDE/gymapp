// Storage. Nothing else in the app touches localStorage directly.
const KEY = 'gymapp.v1';
const SCHEMA = 5;

const FOODS = [
  ['Chicken breast',      'g',     1.65,  0.310],
  ['Chicken thigh',       'g',     1.77,  0.240],
  ['Beef mince 90/10',    'g',     1.76,  0.200],
  ['Tuna in water',       'g',     1.16,  0.260],
  ['Egg',                 'piece', 72,    6.300],
  ['Greek yoghurt',       'g',     0.59,  0.100],
  ['Cheese',              'g',     3.50,  0.250],
  ['Milk',                'ml',    0.64,  0.033],
  ['Rice, cooked',        'g',     1.30,  0.027],
  ['Arabic bread',        'piece', 250,   8.000],
  ['Oats',                'g',     3.89,  0.135],
  ['Lentils, cooked',     'g',     1.16,  0.090],
  ['Potato, cooked',      'g',     0.87,  0.020],
  ['Olive oil',           'ml',    8.84,  0.000],
  ['Mixed nuts',          'g',     6.07,  0.200],
  ['Dates',               'piece', 23,    0.200],
  ['Banana',              'piece', 105,   1.300],
  ['Apple',               'piece', 95,    0.500],
  ['Whey protein scoop',  'piece', 120,   24.000]
];

// The Healthy Meals menu, verbatim from docs/healthy_meals_nutrition_ar_en.xlsx.
// Every row is per 150 g, so the per-gram figures divide by 150. Two rows look
// wrong in the sheet itself and carry a `check` note so the user can correct
// them from the box label; the rest are flagged at display time when their
// macros do not add up to their calories (calc.macroCheck).
// id, name, section, kcal, carbs, protein, fat, check
const MENU = [
  ['hm_fajita',    'Chicken Fajita',            'protein', 579, 5.7,  34.5, 46.5],
  ['hm_butter',    'Butter Chicken',            'protein', 353, 8.3,  24.8, 24.5],
  ['hm_grilled',   'Grilled Chicken',           'protein', 187, 0,    41.4, 2.1],
  ['hm_biryani',   'Chicken Biryani',           'protein', 184, 0,    40.5, 2,
    'Almost the same figures as Grilled Chicken, with 0 g carbs. Probably a copy error in the sheet.'],
  ['hm_apollo',    'Apollo Chicken',            'protein', 210, 1.6,  30.9, 7.2],
  ['hm_tandoori',  'Tandoori Chicken',          'protein', 287, 1.2,  40.8, 13.1],
  ['hm_curry',     'Chicken Curry',             'protein', 291, 4.5,  28.4, 17.8],
  ['hm_hawaiian',  'Hawaiian Chicken',          'protein', 193, 10.3, 14,   10.7],
  ['hm_fishtom',   'Fish in Tomato Sauce',      'protein', 227, 5.5,  35.6, 6.3],
  ['hm_fishpep',   'Fish with Hot Pepper',      'protein', 150, 4,    13,   5.8],
  ['hm_white',     'White Rice',                'carb',    187, 45,   8,    0],
  ['hm_whiteveg',  'White Rice with Vegetables','carb',    187, 45,   8,    0,
    'Identical to plain White Rice in the sheet.'],
  ['hm_brown',     'Brown Rice',                'carb',    168, 30,   5,    3],
  ['hm_biryrice',  'Biryani Rice',              'carb',    223, 48,   6,    0.5],
  ['hm_kabsa',     'Kabsa Rice',                'carb',    223, 45,   6,    0.5],
  ['hm_redpasta',  'Red Pasta',                 'carb',    165, 32.6, 6.1,  1.3],
  ['hm_spinpasta', 'Spinach Pasta',             'carb',    220, 33.2, 9.9,  0.8],
  ['hm_sweetpot',  'Sweet Potato',              'carb',    143, 30,   3,    0],
  ['hm_mashed',    'Mashed Potatoes',           'carb',    200, 36,   6,    1.5],
  ['hm_grillpot',  'Grilled Potatoes',          'carb',    164, 39,   6,    3]
];
const MENU_G = 150;
export const VENDOR = 'Healthy Meals';

function menuFoods() {
  return MENU.map(m => ({
    id: m[0], name: m[1], unit: 'g', group: VENDOR, section: m[2],
    kcalPerUnit: m[3] / MENU_G, carbsPerUnit: m[4] / MENU_G,
    proteinPerUnit: m[5] / MENU_G, fatPerUnit: m[6] / MENU_G,
    check: m[7] || null
  }));
}

// One protein + one carb, both upgraded to 200 g: SAR 10.80 + 3.80.
const MEAL_PLAN = () => ({ vendor: VENDOR, proteinG: 200, carbG: 200, boxPrice: 14.6, currency: 'SAR' });

// name, group, kind, repRange
const EXERCISES = [
  ['Chest press',               'chest',     'upper',     [8, 12]],
  ['Incline press',             'chest',     'upper',     [8, 12]],
  ['Cable fly',                 'chest',     'isolation', [10, 15]],
  ['Triceps pushdown',          'triceps',   'isolation', [10, 15]],
  ['Overhead triceps extension','triceps',   'isolation', [10, 15]],
  ['Lat pulldown',              'back',      'upper',     [8, 12]],
  ['Seated row',                'back',      'upper',     [8, 12]],
  ['Chest-supported row',       'back',      'upper',     [8, 12]],
  ['Face pull',                 'back',      'isolation', [12, 20]],
  ['Biceps curl',               'biceps',    'isolation', [10, 15]],
  ['Leg press',                 'legs',      'lower',     [8, 15]],
  ['Leg extension',             'legs',      'isolation', [10, 15]],
  ['Leg curl',                  'legs',      'isolation', [10, 15]],
  ['Shoulder press',            'shoulders', 'upper',     [8, 12]],
  ['Lateral raise',             'shoulders', 'isolation', [12, 20]],
  ['Calf raise',                'legs',      'isolation', [12, 20]],
  ['Plank',                     'core',      'isolation', [1, 1]]
];

export const TEMPLATES = {
  Push: ['Chest press', 'Incline press', 'Cable fly', 'Triceps pushdown', 'Overhead triceps extension'],
  Pull: ['Lat pulldown', 'Seated row', 'Chest-supported row', 'Face pull', 'Biceps curl'],
  Legs: ['Leg press', 'Leg extension', 'Leg curl', 'Shoulder press', 'Lateral raise']
};

export const REASONS = ['tired', 'busy', 'travel', 'sick', 'sore', 'no motivation', 'gym closed'];

function seed() {
  return {
    schema: SCHEMA,
    meta: { createdAt: today(), lastBackupAt: null, backupIntervalDays: 14, lastPlateauAlertAt: null },
    profile: {
      age: 26, sex: 'male', heightCm: 182, startWeightKg: 97,
      activityMultiplier: null, programStartDate: '2026-12-13'
    },
    schedule: {
      gymDays: [6, 1, 2, 3, 4],
      weekStartsOn: 6,
      sessionTypes: ['Push', 'Pull', 'Legs', 'Cardio', 'Other'],
      rotation: ['Push', 'Pull', 'Legs'],
      history: [{ from: '2026-12-13', gymDays: [6, 1, 2, 3, 4] }]
    },
    membership: {
      paid: 1173, currency: 'SAR',
      startDate: '2026-09-01', endDate: '2027-09-01', visitsBeforeApp: 5
    },
    targets: {
      kcal:     { value: 2100, auto: true },
      protein:  { value: 190,  auto: true },
      fatFloor: { value: 80,   auto: true },
      steps:    { value: 8000, auto: false }
    },
    goals: [
      { id: 'mid', kind: 'mid', startDate: '2026-12-13', targetDate: '2027-02-22',
        targetWeightKg: 92, targetBodyFatPct: null, status: 'active',
        phases: [{ from: '2027-02-08', to: '2027-03-09', label: 'Ramadan', rateMultiplier: 1.0 }] },
      { id: 'long', kind: 'long', startDate: '2026-12-13', targetDate: null,
        targetWeightKg: null, targetBodyFatPct: 15, status: 'active', phases: [] }
    ],
    attendance: [],
    sessions: [],
    scans: [],
    dismissedScans: [],
    foods: FOODS.map((f, i) => ({
      id: 'f' + i, name: f[0], unit: f[1], kcalPerUnit: f[2], proteinPerUnit: f[3]
    })).concat(menuFoods()),
    meals: [],
    boxes: [],
    mealPlan: MEAL_PLAN(),
    days: [],
    bodyweight: [],
    exerciseLibrary: EXERCISES.map(e => ({
      name: e[0], group: e[1], kind: e[2], repRange: e[3],
      incrementKg: e[2] === 'lower' ? 5 : 2.5, lastMachine: '', best: null
    })),
    prefs: { missedLabel: 'Missed', theme: 'dark', heroGoal: 'mid', showFood: true, foodScope: 'dinner' }
  };
}

function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'),
          String(d.getDate()).padStart(2, '0')].join('-');
}

const MIGRATIONS = [];           // index n upgrades schema n -> n+1

// 1 -> 2: segmental scans. Every v1 field keeps its name, so a hand-entered scan
// stays valid; the new groups are simply absent on it.
MIGRATIONS[1] = doc => {
  doc.dismissedScans = doc.dismissedScans || [];
  for (const s of doc.scans || []) {
    if (!s.scanId) s.scanId = s.date + 'T00:00:00';
    if (!s.source) s.source = 'manual';
    if (s.leanMassKg == null && s.weightKg != null && s.fatMassKg != null) {
      s.leanMassKg = Math.round((s.weightKg - s.fatMassKg) * 10) / 10;
    }
  }
};

MIGRATIONS[2] = doc => {
  doc.prefs = doc.prefs || {};
  if (!doc.prefs.heroGoal) doc.prefs.heroGoal = 'mid';
};

// Food logging is off by default: it is the one screen that needs filling in
// every day, and an empty screen is worse than no screen. Settings turns it
// back on and nothing logged is deleted while it is hidden.
MIGRATIONS[3] = doc => {
  doc.prefs = doc.prefs || {};
  if (doc.prefs.showFood === undefined) doc.prefs.showFood = false;
};

// 4 -> 5: dinner from weekly meal-prep boxes (DECISIONS D63-D66). Adds the
// vendor's menu to the library without touching foods already there, starts an
// empty box stock, and turns the Food tab on: the user asked for it back.
MIGRATIONS[4] = doc => {
  doc.foods = doc.foods || [];
  const have = new Set(doc.foods.map(f => f.id));
  for (const f of menuFoods()) if (!have.has(f.id)) doc.foods.push(f);
  doc.boxes = doc.boxes || [];
  doc.mealPlan = doc.mealPlan || MEAL_PLAN();
  doc.prefs = doc.prefs || {};
  doc.prefs.showFood = true;
  if (!doc.prefs.foodScope) doc.prefs.foodScope = 'dinner';
};

function migrate(doc) {
  while ((doc.schema || 0) < SCHEMA) {
    const m = MIGRATIONS[doc.schema];
    if (!m) { doc.schema = SCHEMA; break; }
    m(doc);
    doc.schema++;
  }
  // additive repair: a backup from an older build may lack newer keys
  const base = seed();
  for (const k of Object.keys(base)) if (!(k in doc)) doc[k] = base[k];
  return doc;
}

export let db = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seed();
    return migrate(JSON.parse(raw));
  } catch (e) {
    console.error('store: unreadable, starting fresh', e);
    return seed();
  }
}

let pending = null;
export function save() {
  if (pending) clearTimeout(pending);
  pending = setTimeout(() => {
    pending = null;
    try { localStorage.setItem(KEY, JSON.stringify(db)); }
    catch (e) { console.error('store: save failed', e); }
  }, 120);
}

export function saveNow() {
  if (pending) { clearTimeout(pending); pending = null; }
  localStorage.setItem(KEY, JSON.stringify(db));
}

export function replaceAll(doc) {
  db = migrate(doc);
  saveNow();
}

export function resetAll() {
  db = seed();
  saveNow();
}

export function exportJSON() {
  return JSON.stringify(db, null, 2);
}

// ---- row helpers -----------------------------------------------------------

export function attendanceFor(date) {
  return db.attendance.find(a => a.date === date) || null;
}

export function setAttendance(date, status, reason) {
  const row = attendanceFor(date);
  if (status === null) {
    db.attendance = db.attendance.filter(a => a.date !== date);
  } else if (row) {
    row.status = status; row.reason = reason || null;
  } else {
    db.attendance.push({ date, status, reason: reason || null });
    db.attendance.sort((a, b) => a.date < b.date ? -1 : 1);
  }
  save();
}

// ---- scans -----------------------------------------------------------------

// Every export carries the whole account, so import is keyed on the scan's own
// timestamp: a scan already held is left untouched and re-importing the same
// file changes nothing. A scan the user deleted is remembered in dismissedScans
// so the next import does not resurrect it.
export function upsertScans(incoming) {
  const known = new Set(db.scans.map(s => s.scanId));
  const dropped = new Set(db.dismissedScans || []);
  const added = [];
  let kept = 0, skipped = 0;

  for (const s of incoming) {
    if (dropped.has(s.scanId)) { skipped++; continue; }
    if (known.has(s.scanId)) { kept++; continue; }
    db.scans.push(s);
    added.push(s);
    if (s.weightKg != null) {
      db.bodyweight = db.bodyweight.filter(b => b.date !== s.date);
      db.bodyweight.push({ date: s.date, kg: s.weightKg });
    }
  }
  db.scans.sort((a, b) => (a.scanId || a.date) < (b.scanId || b.date) ? -1 : 1);
  db.bodyweight.sort((a, b) => a.date < b.date ? -1 : 1);
  if (added.length) save();
  return { added, kept, skipped };
}

export function deleteScan(scanId) {
  const s = db.scans.find(x => x.scanId === scanId);
  db.scans = db.scans.filter(x => x.scanId !== scanId);
  if (s && s.source === 'boditrax-csv') {
    db.dismissedScans = db.dismissedScans || [];
    if (!db.dismissedScans.includes(scanId)) db.dismissedScans.push(scanId);
  }
  save();
}

export function sessionsFor(date) {
  return db.sessions.filter(s => s.date === date);
}

export function newId(prefix, date) {
  const stamp = (date || today()).replace(/-/g, '');
  let n = 1, id;
  do { id = prefix + '_' + stamp + '_' + n++; } while (JSON.stringify(db).includes('"' + id + '"'));
  return id;
}

export function exercise(name) {
  const key = String(name || '').trim().toLowerCase();
  return db.exerciseLibrary.find(e => e.name.toLowerCase() === key) || null;
}

export function ensureExercise(name, machine) {
  const clean = String(name || '').trim();
  if (!clean) return null;
  let ex = exercise(clean);
  if (!ex) {
    ex = { name: clean, group: 'other', kind: 'upper', repRange: [8, 12],
           incrementKg: 2.5, lastMachine: machine || '', best: null };
    db.exerciseLibrary.push(ex);
  }
  if (machine) ex.lastMachine = machine;
  return ex;
}

export function dayRow(date, create) {
  let row = db.days.find(d => d.date === date);
  if (!row && create) {
    row = { date, steps: null, bandKcal: null, restingHr: null, sleepHours: null };
    db.days.push(row);
    db.days.sort((a, b) => a.date < b.date ? -1 : 1);
  }
  return row || null;
}

export function mealsFor(date) {
  return db.meals.filter(m => m.date === date);
}

export function food(id) {
  return db.foods.find(f => f.id === id) || null;
}

export function box(id) {
  return (db.boxes || []).find(b => b.id === id) || null;
}

// One record per box, so eating, discarding and counting are all per box.
export function addBoxes(proteinId, carbId, count, boughtOn) {
  const p = db.mealPlan;
  for (let i = 0; i < count; i++) {
    db.boxes.push({ id: newId('b', boughtOn), boughtOn, proteinId, carbId,
                    proteinG: p.proteinG, carbG: p.carbG, price: p.boxPrice,
                    status: 'stocked', mealId: null });
  }
  db.boxes.sort((a, b) => a.boughtOn < b.boughtOn ? -1 : 1);
  save();
}

// Eating a box writes an ordinary dinner meal, so every total that reads meals
// counts it without knowing boxes exist. The two box items carry fromBox so a
// portion change rescales them and leaves any extras alone.
export function eatBox(id, date) {
  const b = box(id);
  if (!b || b.status !== 'stocked') return null;
  const m = { id: newId('m', date), date, slot: 'dinner', homeCooked: false, note: '',
              boxId: b.id, portion: 1,
              items: [ { foodId: b.proteinId, qty: b.proteinG, fromBox: true },
                       { foodId: b.carbId,    qty: b.carbG,    fromBox: true } ] };
  db.meals.push(m);
  b.status = 'eaten'; b.mealId = m.id;
  save();
  return m;
}

// Removing a dinner that came from a box puts the box back in the fridge.
export function removeMeal(mealId) {
  const m = db.meals.find(x => x.id === mealId);
  if (!m) return;
  db.meals = db.meals.filter(x => x.id !== mealId);
  const b = m.boxId ? box(m.boxId) : null;
  if (b) { b.status = 'stocked'; b.mealId = null; }
  save();
}

export const TODAY = today;
