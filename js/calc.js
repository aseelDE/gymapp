// Every formula lives here. Mirrors docs/CALCULATIONS.md section by section.
import { db, TODAY } from './store.js';

export const KCAL_PER_KG_FAT = 7700;
export const PRIOR_RATE = 0.70;          // kg of fat per week, from the user's own Mar 2026 cycle

// ---- dates -----------------------------------------------------------------

export function parseDate(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function fmt(d) {
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'),
          String(d.getDate()).padStart(2, '0')].join('-');
}
export function addDays(s, n) {
  const d = parseDate(s); d.setDate(d.getDate() + n); return fmt(d);
}
export function diffDays(a, b) {            // b - a, in whole days
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}
export const today = TODAY;

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
                'August', 'September', 'October', 'November', 'December'];
export const dayName = s => DAYS[parseDate(s).getDay()];
export const monthName = i => MONTHS[i];
export function prettyDate(s) {
  const d = parseDate(s);
  return dayName(s).slice(0, 3) + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()].slice(0, 3);
}
export function longDate(s) {
  const d = parseDate(s);
  return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
}

// The week runs Saturday -> Friday (schedule.weekStartsOn = 6).
export function weekStart(s) {
  const start = db.schedule.weekStartsOn;
  const back = (parseDate(s).getDay() - start + 7) % 7;
  return addDays(s, -back);
}

// ---- schedule --------------------------------------------------------------

// Changing gym days must never re-score the past: use the entry in force then.
export function scheduleInForce(date) {
  const h = (db.schedule.history || []).filter(e => e.from <= date);
  if (!h.length) return db.schedule.gymDays;
  return h[h.length - 1].gymDays;
}
export const isPlanned = date => scheduleInForce(date).includes(parseDate(date).getDay());
export const isRest = date => !isPlanned(date);

export function plannedDaysInWeek(weekStartDate) {
  let n = 0;
  for (let i = 0; i < 7; i++) if (isPlanned(addDays(weekStartDate, i))) n++;
  return n;
}

export function nextSessionType() {
  const rot = db.schedule.rotation;
  const past = db.sessions.filter(s => rot.includes(s.type))
                          .sort((a, b) => a.date < b.date ? -1 : 1);
  if (!past.length) return rot[0];
  const i = rot.indexOf(past[past.length - 1].type);
  return rot[(i + 1) % rot.length];
}

// ---- weight & body composition --------------------------------------------

export function latestScan() {
  const s = db.scans.filter(x => x.date).sort((a, b) => a.date < b.date ? -1 : 1);
  return s.length ? s[s.length - 1] : null;
}
export function firstScan() {
  const s = db.scans.filter(x => x.date).sort((a, b) => a.date < b.date ? -1 : 1);
  return s.length ? s[0] : null;
}

export function currentWeight() {
  const bw = db.bodyweight.filter(b => b.kg != null).sort((a, b) => a.date < b.date ? -1 : 1);
  if (bw.length) return trendSeries().slice(-1)[0].kg;
  const s = latestScan();
  if (s && s.weightKg != null) return s.weightKg;
  return db.profile.startWeightKg;
}

export function rawWeight() {
  const bw = db.bodyweight.filter(b => b.kg != null).sort((a, b) => a.date < b.date ? -1 : 1);
  if (bw.length) return bw[bw.length - 1].kg;
  const s = latestScan();
  return s && s.weightKg != null ? s.weightKg : db.profile.startWeightKg;
}

// EWMA, alpha 0.25 — tolerant of missing days (docs CALCULATIONS § 12)
// After a long silence the average is not smoothing noise, it is blending two
// different periods: the first weigh-in back would be pulled three quarters of
// the way towards a weight from months ago, and would take about ten days to
// admit the truth. Past this many days the series starts again from the reading
// itself. 21 days is chosen to sit above the fortnightly scan cadence, so a
// normal scan-to-scan gap still smooths.
export const TREND_GAP_DAYS = 21;

export function trendSeries(alpha = 0.25) {
  const rows = db.bodyweight.filter(b => b.kg != null)
                            .sort((a, b) => a.date < b.date ? -1 : 1);
  let t = null, prevDate = null;
  return rows.map(r => {
    const restart = t === null || diffDays(prevDate, r.date) > TREND_GAP_DAYS;
    t = restart ? r.kg : alpha * r.kg + (1 - alpha) * t;
    prevDate = r.date;
    return { date: r.date, raw: r.kg, kg: t, restart };
  });
}

export function trendAt(date) {
  const s = trendSeries().filter(p => p.date <= date);
  return s.length ? s[s.length - 1].kg : null;
}

export function leanMass() {
  const s = latestScan();
  if (s) {
    if (s.leanMassKg != null) return s.leanMassKg;
    if (s.weightKg != null && s.fatMassKg != null) return s.weightKg - s.fatMassKg;
    if (s.weightKg != null && s.bodyFatPct != null) return s.weightKg * (1 - s.bodyFatPct / 100);
  }
  return currentWeight() * (1 - estimatedBodyFat() / 100);
}

// Deurenberg, used only until the first scan exists
export function estimatedBodyFat() {
  const s = latestScan();
  if (s && s.bodyFatPct != null) return s.bodyFatPct;
  const p = db.profile;
  const bmi = currentWeight() / Math.pow(p.heightCm / 100, 2);
  const sex = p.sex === 'male' ? 1 : 0;
  return 1.20 * bmi + 0.23 * p.age - 10.8 * sex - 5.4;
}

// BMI is weight over height squared and nothing else, so it is always derived
// rather than read from a scan: a stored copy could disagree with the weight it
// sits beside. Boditrax exports it; the parser keeps that value only as a
// cross-check on height. BMI is never used for a goal -- see docs/DECISIONS.md.
export const bmiOf = kg =>
  kg != null && db.profile.heightCm ? kg / Math.pow(db.profile.heightCm / 100, 2) : null;

export const bmi = () => bmiOf(currentWeight());

export function goalWeightFromBodyFat(pct) {
  return leanMass() / (1 - pct / 100);
}

// ---- energy ----------------------------------------------------------------

export function bmrFormula(weight = currentWeight()) {
  const p = db.profile;
  const base = 10 * weight + 6.25 * p.heightCm - 5 * p.age;
  return base + (p.sex === 'male' ? 5 : -161);
}

export function stepAverage(days = 7) {
  const from = addDays(today(), -(days - 1));
  const rows = db.days.filter(d => d.date >= from && d.steps != null);
  if (!rows.length) return null;
  return rows.reduce((s, r) => s + r.steps, 0) / rows.length;
}

export function activityMultiplier() {
  if (db.profile.activityMultiplier) return db.profile.activityMultiplier;
  const avg = stepAverage(7);
  if (avg === null) return 1.45;
  if (avg < 5000) return 1.35;
  if (avg < 8000) return 1.45;
  if (avg < 12000) return 1.55;
  return 1.65;
}

export function bmr() {
  const s = latestScan();
  if (s && s.bmr) return { value: s.bmr, source: 'scan' };
  return { value: bmrFormula(), source: 'formula' };
}

export function tdee() {
  const m = measuredTdee();
  if (m) return { value: m.value, source: 'measured', detail: m };
  const b = bmr();
  return { value: b.value * activityMultiplier(), source: b.source };
}

// docs CALCULATIONS § 4
export function measuredTdee() {
  if (!intakeTracked()) return null;          // dinner alone is not intake (D65)
  const scans = db.scans.filter(s => s.fatMassKg != null)
                        .sort((a, b) => a.date < b.date ? -1 : 1);
  if (scans.length < 2) return null;
  const a = scans[scans.length - 2], b = scans[scans.length - 1];
  const days = diffDays(a.date, b.date);
  if (days < 14) return null;
  const logged = [];
  for (let i = 1; i <= days; i++) {
    const d = addDays(a.date, i);
    const k = kcalOn(d);
    if (k > 0) logged.push(k);
  }
  if (logged.length < days * 0.8) return null;
  const avg = logged.reduce((s, x) => s + x, 0) / logged.length;
  const fatLost = a.fatMassKg - b.fatMassKg;
  return {
    value: avg + (fatLost * KCAL_PER_KG_FAT / days),
    avgKcal: avg, days, fatLost, from: a.date, to: b.date
  };
}

// A scan taken before the program began measures a different regime. It stays in
// the charts and still pins lean mass, but it never feeds the rate the app
// forecasts with. See docs/DECISIONS.md D36.
export function isPrePlan(scan) {
  const start = db.profile.programStartDate;
  return !!(start && scan && scan.date < start);
}

export function prePlanScans() {
  return db.scans.filter(isPrePlan);
}

// ---- adaptive rate (docs CALCULATIONS § 9) ---------------------------------

export function adaptiveRate() {
  const scans = db.scans.filter(s => s.fatMassKg != null && !isPrePlan(s))
                        .sort((a, b) => a.date < b.date ? -1 : 1);
  const usable = [];
  for (const s of scans) {
    if (!usable.length || diffDays(usable[usable.length - 1].date, s.date) >= 7) usable.push(s);
  }
  const n = usable.length;
  if (n < 3) {
    return { rate: PRIOR_RATE, source: 'prior', n, needed: 3 - n, se: null,
             prePlan: prePlanScans().length };
  }
  const t0 = usable[0].date;
  const pts = usable.map(s => ({
    x: diffDays(t0, s.date),
    y: s.fatMassKg,
    w: Math.pow(0.5, diffDays(s.date, today()) / 42)
  }));
  const W = pts.reduce((a, p) => a + p.w, 0);
  const mx = pts.reduce((a, p) => a + p.w * p.x, 0) / W;
  const my = pts.reduce((a, p) => a + p.w * p.y, 0) / W;
  let num = 0, den = 0;
  for (const p of pts) { num += p.w * (p.x - mx) * (p.y - my); den += p.w * Math.pow(p.x - mx, 2); }
  const slope = den === 0 ? 0 : num / den;
  const observed = -slope * 7;
  const k = 2;
  let rate = (n * observed + k * PRIOR_RATE) / (n + k);
  rate = Math.min(1.5, Math.max(0.1, rate));
  // residual spread, for the confidence band
  const intercept = my - slope * mx;
  let ss = 0;
  for (const p of pts) ss += p.w * Math.pow(p.y - (intercept + slope * p.x), 2);
  const se = n > 2 ? Math.sqrt(ss / (W * (n - 2))) : null;
  return { rate, observed, source: 'measured', n, se, weight: n / (n + k) };
}

export function muscleRate(weekIndex) {
  if (weekIndex <= 12) return 0.12;
  if (weekIndex <= 24) return 0.06;
  return 0.03;
}

export function phaseMultiplier(goal, date) {
  for (const p of goal.phases || []) {
    if (date >= p.from && date <= p.to) return p.rateMultiplier;
  }
  return 1.0;
}

// Walk forward week by week. Returns the series and the projection for a date.
export function project(goal, untilDate) {
  const rate = adaptiveRate();
  let w = currentWeight();
  const out = [{ date: today(), kg: w }];
  const horizon = untilDate ? Math.max(1, Math.ceil(diffDays(today(), untilDate) / 7)) : 104;
  for (let week = 1; week <= horizon; week++) {
    const date = addDays(today(), week * 7);
    w += -(rate.rate * phaseMultiplier(goal, date)) + muscleRate(week);
    out.push({ date, kg: w });
  }
  return { series: out, rate };
}

export function projectOn(goal, date) {
  const { series, rate } = project(goal, date);
  const last = series[series.length - 1];
  let band = null;
  if (rate.se && rate.n >= 4) {
    const weeks = diffDays(today(), date) / 7;
    band = 1.96 * rate.se * Math.sqrt(Math.max(1, weeks));
  }
  return { kg: last.kg, band, rate };
}

export function reachableDate(goal, targetWeight) {
  const rate = adaptiveRate();
  let w = currentWeight();
  if (w <= targetWeight) return today();
  for (let week = 1; week <= 104; week++) {
    const date = addDays(today(), week * 7);
    w += -(rate.rate * phaseMultiplier(goal, date)) + muscleRate(week);
    if (w <= targetWeight) return date;
  }
  return null;
}

export function verdict(goal) {
  const target = goalTargetWeight(goal);
  if (target == null || !goal.targetDate) return null;
  const weeks = diffDays(today(), goal.targetDate) / 7;
  const w = currentWeight();
  if (weeks <= 0) return { band: 'past', label: 'date has passed' };
  const netNeeded = (w - target) / weeks;
  const fatNeeded = netNeeded + muscleRate(1);
  const pct = (fatNeeded / w) * 100;
  const deficit = fatNeeded * KCAL_PER_KG_FAT / 7;
  const kcal = tdee().value - deficit;
  const floor = Math.max(bmr().value, 1500);
  let band, label;
  if (netNeeded <= 0)      { band = 'done';        label = 'already there'; }
  else if (kcal < floor)   { band = 'unreachable'; label = 'not reachable by this date'; }
  else if (pct > 1.5)      { band = 'unreachable'; label = 'not reachable by this date'; }
  else if (pct > 1.0)      { band = 'aggressive';  label = 'aggressive — muscle loss likely'; }
  else if (pct > 0.5)      { band = 'solid';       label = 'solid'; }
  else                     { band = 'comfortable'; label = 'comfortable'; }
  return { band, label, pct, fatNeeded, netNeeded, kcal, floor, weeks };
}

export function goalTargetWeight(goal) {
  if (goal.targetWeightKg != null) return goal.targetWeightKg;
  if (goal.targetBodyFatPct != null) return goalWeightFromBodyFat(goal.targetBodyFatPct);
  return null;
}

// The strip marks one goal. A long goal is already a body-fat percentage; a mid
// goal is a weight, so its percentage is the fat left at that weight once lean
// mass is subtracted -- 92 kg against 67.3 kg of lean is 26.8% fat. That moves
// as lean mass does, which is correct: the same scale weight is a different
// body depending on what it is made of.
export function goalFatPct(goal) {
  if (!goal) return null;
  if (goal.targetBodyFatPct != null) return goal.targetBodyFatPct;
  const w = goal.targetWeightKg;
  if (w == null || !w) return null;
  const lean = leanMass();
  if (lean == null || lean >= w) return null;
  return (w - lean) / w * 100;
}

// Which goal the Today strip marks. Settings chooses; an inactive or missing
// choice falls back to the other one rather than leaving the strip unmarked.
export function heroGoal() {
  const want = (db.prefs && db.prefs.heroGoal) || 'mid';
  return (want === 'long' ? longGoal() : midGoal()) ||
         (want === 'long' ? midGoal() : longGoal());
}

export const midGoal = () => db.goals.find(g => g.kind === 'mid' && g.status === 'active') || null;
export const longGoal = () => db.goals.find(g => g.kind === 'long' && g.status === 'active') || null;

// ---- targets ---------------------------------------------------------------

export function targets() {
  const t = db.targets, w = currentWeight();
  const b = bmr(), e = tdee();
  const rate = adaptiveRate().rate;
  const floor = Math.max(b.value, 1500);
  const autoKcal = Math.max(floor, e.value - (rate * KCAL_PER_KG_FAT / 7));
  const autoProtein = 2.0 * w;
  const autoFat = 0.8 * w;
  const kcal = t.kcal.auto ? round10(autoKcal) : t.kcal.value;
  const protein = t.protein.auto ? round10(autoProtein) : t.protein.value;
  const fatFloor = t.fatFloor.auto ? round10(autoFat) : t.fatFloor.value;
  const carbs = Math.max(0, (kcal - 4 * protein - 9 * fatFloor) / 4);
  return { kcal, protein, fatFloor, carbs, steps: t.steps.value,
           bmr: b, tdee: e, rate, floor };
}
const round10 = n => Math.round(n / 10) * 10;

// ---- food ------------------------------------------------------------------

// docs CALCULATIONS § 13. Carbs and fat are optional on a food: the seeded
// staples only ever carried kcal and protein.
export function foodMacros(f, qty) {
  if (!f) return { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  return { kcal: f.kcalPerUnit * qty, protein: (f.proteinPerUnit || 0) * qty,
           carbs: (f.carbsPerUnit || 0) * qty, fat: (f.fatPerUnit || 0) * qty };
}
const addMacros = (a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein,
                               carbs: a.carbs + b.carbs, fat: a.fat + b.fat });
const food = id => db.foods.find(x => x.id === id) || null;

export function itemsMacros(items) {
  return (items || []).reduce((t, it) => addMacros(t, foodMacros(food(it.foodId), it.qty)),
                              { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

export function mealTotals(date) {
  let t = { kcal: 0, protein: 0, carbs: 0, fat: 0 }, meals = 0, home = 0;
  for (const m of db.meals.filter(x => x.date === date)) {
    meals++;
    if (m.homeCooked) home++;
    t = addMacros(t, itemsMacros(m.items));
  }
  return { ...t, meals, home };
}

// Is a day's food log the whole day's intake? Only when every meal is tracked.
// While the user logs dinner alone (prefs.foodScope 'dinner', D65), no formula
// may read the food log as what was eaten that day.
export const intakeTracked = () => (db.prefs && db.prefs.foodScope) === 'full';
export const kcalOn = date => intakeTracked() ? mealTotals(date).kcal : 0;

// The label's calories against 4/4/9 from its own macros. A gap over 10 % means
// one of the numbers on the menu is wrong; the user corrects it from the box.
export function macroCheck(f, per = 150) {
  if (!f || !f.group || f.carbsPerUnit == null || f.fatPerUnit == null) return null;
  const label = f.kcalPerUnit * per;
  const fromMacros = (4 * f.carbsPerUnit + 4 * f.proteinPerUnit + 9 * f.fatPerUnit) * per;
  const off = label ? Math.abs(fromMacros - label) / label : 0;
  return { label, fromMacros, off, flagged: off > 0.10 };
}

// ---- boxes (docs CALCULATIONS § 13) ----------------------------------------

export function boxMacros(b) {
  return addMacros(foodMacros(food(b.proteinId), b.proteinG), foodMacros(food(b.carbId), b.carbG));
}
export function boxLabel(b) {
  const p = food(b.proteinId), c = food(b.carbId);
  return (p ? p.name : 'removed food') + ' + ' + (c ? c.name : 'removed food');
}

// Boxes still in the fridge, one row per protein + carb + size, oldest first so
// the box bought earliest is the one a tap eats.
export function boxStock() {
  const groups = new Map();
  for (const b of db.boxes || []) {
    if (b.status !== 'stocked') continue;
    const k = b.proteinId + '|' + b.carbId + '|' + b.proteinG + '|' + b.carbG;
    if (!groups.has(k)) groups.set(k, { key: k, ids: [], sample: b });
    groups.get(k).ids.push(b.id);
  }
  return [...groups.values()];
}

// Spending is counted on the day a box is bought, by Saturday-to-Friday week.
// A box thrown away still cost what it cost.
export function boxWeek(anyDate = today()) {
  const start = weekStart(anyDate), end = addDays(start, 6);
  const bought = (db.boxes || []).filter(b => b.boughtOn >= start && b.boughtOn <= end);
  const eatenOn = b => (db.meals.find(m => m.id === b.mealId) || {}).date || '';
  const eaten = (db.boxes || []).filter(b => b.status === 'eaten' &&
    eatenOn(b) >= start && eatenOn(b) <= end);
  return {
    start, end,
    bought: bought.length,
    spend: bought.reduce((s, b) => s + (b.price || 0), 0),
    eaten: eaten.length,
    discarded: bought.filter(b => b.status === 'discarded').length
  };
}

export function homeCookedPct(days = 28) {
  const from = addDays(today(), -(days - 1));
  const rows = db.meals.filter(m => m.date >= from);
  if (!rows.length) return null;
  return rows.filter(m => m.homeCooked).length / rows.length * 100;
}

// ---- attendance ------------------------------------------------------------

export function gymStreak() {
  let n = 0, d = today();
  // today only counts once logged; never breaks the streak on its own
  if (!(db.attendance.find(a => a.date === d))) d = addDays(d, -1);
  for (let i = 0; i < 400; i++) {
    if (d < db.profile.programStartDate) break;
    if (isPlanned(d)) {
      const row = db.attendance.find(a => a.date === d);
      if (row && row.status === 'went') n++;
      else break;
    }
    d = addDays(d, -1);
  }
  return n;
}

export function logStreak() {
  let n = 0, d = today();
  const has = date => db.attendance.some(a => a.date === date)
    || db.sessions.some(s => s.date === date)
    || db.meals.some(m => m.date === date)
    || db.bodyweight.some(b => b.date === date)
    || db.days.some(x => x.date === date && (x.steps != null || x.bandKcal != null));
  if (!has(d)) d = addDays(d, -1);
  while (has(d) && n < 400) { n++; d = addDays(d, -1); }
  return n;
}

export function weekAttendance(anyDate = today()) {
  const start = weekStart(anyDate);
  let went = 0;
  for (let i = 0; i < 7; i++) {
    const d = addDays(start, i);
    const row = db.attendance.find(a => a.date === d);
    if (row && row.status === 'went') went++;
  }
  return { went, planned: plannedDaysInWeek(start), start };
}

export function adherence() {
  let went = 0, missed = 0, unlogged = 0;
  let d = db.profile.programStartDate;
  const end = today();
  while (d < end) {
    if (isPlanned(d)) {
      const row = db.attendance.find(a => a.date === d);
      if (row && row.status === 'went') went++;
      else if (row && row.status === 'missed') missed++;
      else unlogged++;
    }
    d = addDays(d, 1);
  }
  const denom = went + missed + unlogged;
  return { went, missed, unlogged, pct: denom ? went / denom * 100 : null };
}

export function adherenceByWeekday() {
  const out = {};
  let d = db.profile.programStartDate;
  const end = today();
  while (d < end) {
    if (isPlanned(d)) {
      const wd = parseDate(d).getDay();
      out[wd] = out[wd] || { went: 0, total: 0, day: DAYS[wd] };
      out[wd].total++;
      const row = db.attendance.find(a => a.date === d);
      if (row && row.status === 'went') out[wd].went++;
    }
    d = addDays(d, 1);
  }
  return out;
}

export function visits() {
  return db.attendance.filter(a => a.status === 'went').length
       + (db.membership.visitsBeforeApp || 0);
}

export function membership() {
  const m = db.membership;
  const total = diffDays(m.startDate, m.endDate);
  const used = Math.max(0, diffDays(m.startDate, today()));
  const left = Math.max(0, diffDays(today(), m.endDate));
  const v = visits();
  const perVisit = v ? m.paid / v : null;
  const weeksLeft = left / 7;
  const planned = plannedDaysInWeek(weekStart(today()));
  const projectedVisits = v + weeksLeft * planned;
  return { total, used, left, visits: v, perVisit,
           projectedPerVisit: projectedVisits ? m.paid / projectedVisits : null,
           paid: m.paid, currency: m.currency };
}

// ---- workout ---------------------------------------------------------------

export const e1rm = (weight, reps) => weight * (1 + reps / 30);
export const setVolume = s => (s.reps || 0) * (s.weight || 0);
export function exerciseVolume(ex) {
  return (ex.sets || []).reduce((a, s) => a + setVolume(s), 0);
}
export function topSet(sets) {
  let best = null;
  for (const s of sets || []) {
    if (!s.weight) continue;
    if (!best || s.weight > best.weight || (s.weight === best.weight && s.reps > best.reps)) best = s;
  }
  return best;
}
export function sessionVolume(s) {
  return (s.exercises || []).reduce((a, ex) => a + exerciseVolume(ex), 0);
}
export function cardioMinutes(s) {
  return (s.cardio || []).reduce((a, c) => a + (c.minutes || 0), 0);
}

export function lastPerformance(name, beforeDate) {
  const key = name.trim().toLowerCase();
  const found = db.sessions
    .filter(s => !beforeDate || s.date < beforeDate)
    .sort((a, b) => a.date < b.date ? 1 : -1);
  for (const s of found) {
    const ex = (s.exercises || []).find(e => (e.name || '').trim().toLowerCase() === key);
    if (ex && (ex.sets || []).length) return { date: s.date, ex };
  }
  return null;
}

// Derived cache; rebuilt from sessions so an edit can never leave a phantom PR.
export function rebuildBests() {
  for (const e of db.exerciseLibrary) e.best = null;
  for (const s of db.sessions.slice().sort((a, b) => a.date < b.date ? -1 : 1)) {
    for (const ex of s.exercises || []) {
      const lib = db.exerciseLibrary.find(
        l => l.name.toLowerCase() === (ex.name || '').trim().toLowerCase());
      if (!lib) continue;
      const t = topSet(ex.sets);
      if (!t) continue;
      const b = lib.best || { weight: 0, e1rm: 0, volume: 0 };
      const vol = exerciseVolume(ex), est = e1rm(t.weight, t.reps);
      if (t.weight > b.weight) { b.weight = t.weight; b.weightDate = s.date; b.weightReps = t.reps; }
      if (est > b.e1rm)        { b.e1rm = est;        b.e1rmDate = s.date; }
      if (vol > b.volume)      { b.volume = vol;      b.volumeDate = s.date; }
      lib.best = b;
    }
  }
}

// PRs set by one session, compared against everything before it
export function prsIn(session) {
  const out = [];
  for (const ex of session.exercises || []) {
    const t = topSet(ex.sets);
    if (!t) continue;
    let bw = 0, be = 0, bv = 0;
    for (const s of db.sessions) {
      if (s.date > session.date || s.id === session.id) continue;
      const prev = (s.exercises || []).find(
        e => (e.name || '').trim().toLowerCase() === (ex.name || '').trim().toLowerCase());
      if (!prev) continue;
      const pt = topSet(prev.sets);
      if (pt) { bw = Math.max(bw, pt.weight); be = Math.max(be, e1rm(pt.weight, pt.reps)); }
      bv = Math.max(bv, exerciseVolume(prev));
    }
    if (t.weight > bw) out.push({ name: ex.name, kind: 'weight', value: t.weight, reps: t.reps });
    else if (e1rm(t.weight, t.reps) > be + 0.5) out.push({ name: ex.name, kind: 'e1rm', value: e1rm(t.weight, t.reps) });
    else if (exerciseVolume(ex) > bv && bv > 0) out.push({ name: ex.name, kind: 'volume', value: exerciseVolume(ex) });
  }
  return out;
}

// ---- progressive overload (docs CALCULATIONS § 10) -------------------------

export function overloadSuggestion(name, beforeDate) {
  const lib = db.exerciseLibrary.find(
    e => e.name.toLowerCase() === String(name || '').trim().toLowerCase());
  const range = (lib && lib.repRange) || [8, 12];
  const inc = (lib && lib.incrementKg) || 2.5;
  const last = lastPerformance(name, beforeDate);
  if (!last) return { text: 'first time — find a working weight', last: null };
  const sets = (last.ex.sets || []).filter(s => s.weight != null && s.reps != null);
  if (!sets.length) return { text: 'no numbers last time', last };
  const w = Math.max(...sets.map(s => s.weight));
  const working = sets.filter(s => s.weight === w);
  const allTop = working.every(s => s.reps >= range[1]);
  const anyLow = working.some(s => s.reps < range[0]);

  // three sessions stuck on the same weight is a stall
  let stuck = 0;
  let cursor = last.date;
  for (let i = 0; i < 3; i++) {
    const p = lastPerformance(name, addDays(cursor, 1));
    if (!p) break;
    const pw = Math.max(0, ...(p.ex.sets || []).map(s => s.weight || 0));
    if (pw === w) { stuck++; cursor = addDays(p.date, -1); } else break;
  }

  if (allTop) {
    return { weight: w + inc, reps: range[0], last, stall: false,
             text: 'go up to ' + (w + inc) + ' kg × ' + range[0] };
  }
  if (anyLow && stuck >= 3) {
    const back = Math.round((w * 0.9) / 2.5) * 2.5;
    return { weight: back, reps: range[0], last, stall: true,
             text: 'stalled three sessions — drop to ' + back + ' kg and build back' };
  }
  if (anyLow) {
    return { weight: w, reps: range[0], last, stall: false,
             text: 'hold ' + w + ' kg until every set clears ' + range[0] };
  }
  const reps = Math.min(range[1], Math.max(...working.map(s => s.reps)) + 1);
  return { weight: w, reps, last, stall: false, text: w + ' kg × ' + reps };
}

// ---- plateau (docs CALCULATIONS § 11) --------------------------------------

export function plateauCheck() {
  const t = targets();
  const cooldown = db.meta.lastPlateauAlertAt;
  if (cooldown && diffDays(cooldown, today()) < 14) return null;
  // trendAt carries the last known weight forward, so a stale series would read
  // as "flat" when it only means nothing has been weighed. Importing old scans
  // made that reachable.
  const last = db.bodyweight.length ? db.bodyweight[db.bodyweight.length - 1].date : null;
  if (!last || diffDays(last, today()) > 10) return null;
  const now = trendAt(today()), then = trendAt(addDays(today(), -14));
  if (now == null || then == null) return null;
  const flat = Math.abs(now - then) < 0.4;
  if (!flat) return null;

  if (!intakeTracked()) {
    return { kind: 'unverified', logged: 0,
             text: 'Weight has not moved in 14 days. Only dinner is logged, so the app '
                   + 'cannot tell whether intake is on target. Hold the plan and keep weighing.' };
  }
  let logged = 0, sum = 0;
  for (let i = 0; i < 14; i++) {
    const k = kcalOn(addDays(today(), -i));
    if (k > 0) { logged++; sum += k; }
  }
  if (logged < 10) {
    return { kind: 'unverified', logged,
             text: 'Weight has not moved in 14 days, but food was logged on only '
                   + logged + ' of them. Log a full week before changing anything.' };
  }
  const avg = sum / logged;
  if (Math.abs(avg - t.kcal) / t.kcal > 0.15) {
    return { kind: 'off-target', logged, avg,
             text: 'Weight has not moved in 14 days, and intake averaged '
                   + Math.round(avg) + ' kcal against a ' + t.kcal
                   + ' kcal target. Hit the target for a week before changing it.' };
  }
  const weeksIn = diffDays(db.profile.programStartDate, today()) / 7;
  return { kind: 'plateau', logged, avg, weeksIn,
           suggestBreak: weeksIn > 10,
           text: 'Fourteen days flat with food on target. Either cut about 150 kcal, or take '
                 + 'a 7–10 day break at maintenance.' };
}

// ---- the headline ----------------------------------------------------------

export function sinceFirstScan() {
  const onPlan = db.scans.filter(s => !isPrePlan(s)).sort((x, y) => x.date < y.date ? -1 : 1);
  const a = onPlan.length ? onPlan[0] : firstScan();
  const b = latestScan();
  if (!a || !b || a.date === b.date) return null;
  const out = { from: a.date, to: b.date };
  if (a.fatMassKg != null && b.fatMassKg != null) out.fat = b.fatMassKg - a.fatMassKg;
  if (a.muscleMassKg != null && b.muscleMassKg != null) out.muscle = b.muscleMassKg - a.muscleMassKg;
  if (a.weightKg != null && b.weightKg != null) out.weight = b.weightKg - a.weightKg;
  return out;
}

export function backupDue() {
  const last = db.meta.lastBackupAt;
  if (!last) return diffDays(db.meta.createdAt, today()) >= 7;
  return diffDays(last, today()) >= (db.meta.backupIntervalDays || 14);
}

export function scanDue() {
  const s = latestScan();
  if (!s) return { due: true, days: null };
  const since = diffDays(s.date, today());
  return { due: since >= 14, days: 14 - since, since };
}
