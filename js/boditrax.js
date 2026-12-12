// Boditrax full-account CSV -> scan rows.
//
// The export is a multi-section CSV. Sections are introduced by a line holding a
// single field; each section then carries its own header row. We read only
// "User Scan Details", plus height and date of birth, and drop everything else.
//
// "User Login Details" carries the account email and login IP addresses. It is
// discarded HERE, at the parser, so it can never reach localStorage and so it can
// never appear in an exported backup. Do not move that filter downstream.

const KG = {
  BodyWeight: 'weightKg',
  FatMass: 'fatMassKg',
  MuscleMass: 'muscleMassKg',
  FatFreeMass: 'leanMassKg',
  BoneMass: 'boneMassKg',
  WaterMass: 'waterMassKg',
  VisceralFatRating: 'visceralFat',
  MetabolicAge: 'metabolicAge',
  BodyMassIndex: 'bmi'
};
const SEG_FAT = {
  TrunkFatMass: 'core', LeftArmFatMass: 'leftArm', RightArmFatMass: 'rightArm',
  LeftLegFatMass: 'leftLeg', RightLegFatMass: 'rightLeg'
};
const SEG_MUS = {
  TrunkMuscleMass: 'core', LeftArmMuscleMass: 'leftArm', RightArmMuscleMass: 'rightArm',
  LeftLegMuscleMass: 'leftLeg', RightLegMuscleMass: 'rightLeg'
};
const WATER = { IntraCellularWaterMass: 'intracellular', ExtraCellularWaterMass: 'extracellular' };
const PHASE = {
  PhaseAngleLeftArm: 'leftArm', PhaseAngleRightArm: 'rightArm',
  PhaseAngleLeftLeg: 'leftLeg', PhaseAngleRightLeg: 'rightLeg'
};
const SCORE = { BoditraxScore: 'boditrax', LegMuscleScore: 'legMuscle' };

export const KJ_PER_KCAL = 4.184;

// --- CSV tokenising ---------------------------------------------------------

function splitRow(line) {
  const out = [];
  let cur = '', q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') { out.push(cur); cur = ''; }
    else cur += c;
  }
  out.push(cur);
  return out.map(s => s.trim());
}

// "9/27/2026 2:34:32 PM" -> { date:'2026-09-27', id:'2026-09-27T14:34:32' }
// Parsed as LOCAL time on purpose: a UTC boundary would file an evening scan on
// the wrong calendar day. See CLAUDE.md on dates.
export function parseStamp(raw) {
  const m = String(raw).trim().match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?)?$/i);
  if (!m) return null;
  const [, mo, da, yr, hhR, mi, se, ap] = m;
  let hh = hhR == null ? 0 : +hhR;
  if (ap) {
    const up = ap.toUpperCase();
    if (up === 'PM' && hh < 12) hh += 12;
    if (up === 'AM' && hh === 12) hh = 0;
  }
  const p = v => String(v).padStart(2, '0');
  const date = `${yr}-${p(mo)}-${p(da)}`;
  return { date, id: `${date}T${p(hh)}:${p(mi || 0)}:${p(se || 0)}` };
}

const num = v => {
  const f = parseFloat(String(v).replace(/[^\d.\-]/g, ''));
  return Number.isFinite(f) ? f : null;
};
const r1 = v => v == null ? null : Math.round(v * 10) / 10;

// --- parse ------------------------------------------------------------------

export function parseBoditraxCsv(text) {
  const lines = String(text).replace(/^\uFEFF/, '').split(/\r?\n/);
  let section = null, header = null;
  const rows = [];
  const profile = {};

  for (const raw of lines) {
    if (!raw.trim()) continue;
    const cells = splitRow(raw);
    // a section title is a line with a single field
    if (cells.length === 1) { section = cells[0]; header = null; continue; }
    if (!header) {
      header = cells;
      continue;                                   // header counts are not trusted
    }
    if (section === 'User Scan Details') {
      if (cells.length >= 3) rows.push(cells);
    } else if (section === 'User Physique Details') {
      const h = num(cells[0]);
      if (h && h > 80 && h < 260) profile.heightCm = h;
    } else if (section === 'User Details') {
      // header names four columns over five values ("FirstName LastName" is two
      // fields), so read the date positionally and ignore the rest.
      for (const c of cells) {
        const st = parseStamp(c);
        if (st && st.date < '2015-01-01') { profile.dob = st.date; break; }
      }
      const g = cells.find(c => /^(male|female)$/i.test(c));
      if (g) profile.sex = g.toLowerCase();
    }
    // "User Login Details" and anything unknown: dropped on purpose.
  }

  const byId = new Map();
  for (const [metric, value, created] of rows) {
    const st = parseStamp(created);
    if (!st) continue;
    if (!byId.has(st.id)) byId.set(st.id, { scanId: st.id, date: st.date, raw: {} });
    const s = byId.get(st.id);
    const v = num(value);
    if (v == null) continue;
    s.raw[metric] = v;
    assign(s, metric, v);
  }

  const scans = [];
  const rejected = [];
  for (const s of [...byId.values()].sort((a, b) => a.scanId < b.scanId ? -1 : 1)) {
    derive(s);
    const bad = validate(s);
    if (bad) rejected.push({ date: s.date, reason: bad });
    else scans.push(s);
  }
  return { scans, rejected, profile };
}

function assign(s, metric, v) {
  if (KG[metric] != null) { s[KG[metric]] = v; return; }
  if (SEG_FAT[metric]) { (s.segments ||= {}); (s.segments.fat ||= {})[SEG_FAT[metric]] = v; return; }
  if (SEG_MUS[metric]) { (s.segments ||= {}); (s.segments.muscle ||= {})[SEG_MUS[metric]] = v; return; }
  if (WATER[metric]) { (s.water ||= {})[WATER[metric]] = v; return; }
  // Boditrax reports phase angle negative; the sign is a convention, not a reading.
  if (PHASE[metric]) { (s.phaseAngle ||= {})[PHASE[metric]] = Math.abs(v); return; }
  if (SCORE[metric]) { (s.scores ||= {})[SCORE[metric]] = v; return; }
  if (metric === 'BasalMetabolicRatekJ') {
    s.bmrKj = v;
    s.bmr = Math.round(v / KJ_PER_KCAL);          // the file is kJ; the app is kcal
  }
  // Age and Height repeat per scan and are derived upstream; ignored here.
}

function derive(s) {
  // Neither percentage exists in the export.
  if (s.weightKg) {
    if (s.fatMassKg != null) s.bodyFatPct = r1(s.fatMassKg / s.weightKg * 100);
    if (s.waterMassKg != null) s.waterPct = r1(s.waterMassKg / s.weightKg * 100);
  }
  if (s.leanMassKg == null && s.weightKg != null && s.fatMassKg != null) {
    s.leanMassKg = r1(s.weightKg - s.fatMassKg);
  }
  s.source = 'boditrax-csv';
}

const sum = o => o ? Object.values(o).reduce((a, b) => a + b, 0) : null;

// The segments reconcile exactly in a good export, so the import can check its
// own parse instead of trusting it.
function validate(s) {
  if (s.weightKg == null) return 'no body weight';
  if (s.weightKg < 30 || s.weightKg > 300) return 'weight ' + s.weightKg + ' kg is out of range';
  if (s.bmr != null && (s.bmr < 800 || s.bmr > 5000)) {
    return 'BMR ' + s.bmr + ' kcal is out of range (a kJ value left unconverted?)';
  }
  const checks = [
    ['fat segments', sum(s.segments && s.segments.fat), s.fatMassKg],
    ['muscle segments', sum(s.segments && s.segments.muscle), s.muscleMassKg],
    ['water split', sum(s.water), s.waterMassKg]
  ];
  for (const [what, got, want] of checks) {
    if (got != null && want != null && Math.abs(got - want) > 0.15) {
      return what + ' sum to ' + got.toFixed(1) + ', not ' + want.toFixed(1);
    }
  }
  return null;
}
