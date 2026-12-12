// Segmental body map: an anatomical silhouette read as an instrument.
//
// The outline is a body so the screen still says "you"; the calibrated scale and
// the per-region waterline readouts make it a measurement rather than a picture.
// Fill height is the datum. Nothing here is decorative: a region that holds no
// value is simply not filled. See docs/DESIGN.md § Body map.

import { db } from './store.js';
import { isPrePlan } from './calc.js';

export const COLOR = { fat: '#3D8BFD', muscle: '#E8743B', water: '#19B6A8' };
const NAME = { fat: 'fat', muscle: 'muscle', water: 'water' };

// Coordinates are a 200 x 410 box. Anatomical left renders on screen right.
const mir = d => d.replace(/(-?[\d.]+),(-?[\d.]+)/g, (_, x, y) => (200 - parseFloat(x)).toFixed(1) + ',' + y);

const TORSO = 'M78,68 C70,70 62,74 58,80 C56,86 57,92 60,96 C64,104 68,112 70,124 ' +
  'C71,136 70,150 69,164 C68,178 70,192 72,204 C73,208 76,211 80,211 L120,211 ' +
  'C124,211 127,208 128,204 C130,192 132,178 131,164 C130,150 129,136 130,124 ' +
  'C132,112 136,104 140,96 C143,92 144,86 142,80 C138,74 130,70 122,68 Z';
const ARM = 'M58,80 C50,84 45,92 43,102 C41,114 40,126 39,138 C38,150 37,162 36,174 ' +
  'C35,184 34,192 34,197 C34,201 37,203 41,203 C45,203 48,201 48,197 C49,190 51,178 53,166 ' +
  'C55,152 57,138 59,124 C60,112 61,100 62,92 C62,86 61,82 58,80 Z';
const LEG = 'M72,213 C72,213 78,217 88,217 C96,217 100,213 100,213 C101,228 100,243 98,258 ' +
  'C96,272 94,284 93,296 C93,302 94,308 95,316 C97,328 98,340 97,352 C96,366 94,378 93,388 ' +
  'C93,392 90,394 86,394 C82,394 79,392 79,388 C78,378 76,366 75,352 C74,340 75,328 77,316 ' +
  'C78,308 79,302 79,296 C78,284 76,272 74,258 C72,243 71,228 72,213 Z';

export const REGIONS = [
  { id: 'core',     label: 'Core',      d: TORSO,    t: 68,  b: 211, cx: 100, side: 'r', hit: [58, 65, 84, 148] },
  { id: 'rightArm', label: 'Right arm', d: ARM,      t: 80,  b: 203, cx: 41,  side: 'l', hit: [28, 78, 38, 126] },
  { id: 'leftArm',  label: 'Left arm',  d: mir(ARM), t: 80,  b: 203, cx: 159, side: 'r', hit: [134, 78, 38, 126] },
  { id: 'rightLeg', label: 'Right leg', d: LEG,      t: 213, b: 394, cx: 86,  side: 'l', hit: [64, 213, 36, 181] },
  { id: 'leftLeg',  label: 'Left leg',  d: mir(LEG), t: 213, b: 394, cx: 114, side: 'r', hit: [100, 213, 36, 181] }
];

const RULER_TOP = 60, RULER_BOT = 396;
const segsOf = (s, metric) => (s && s.segments && s.segments[metric]) || null;
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);

export function hasSegments(s) {
  return !!(s && s.segments && (s.segments.fat || s.segments.muscle));
}

// fill height, 0..1
function level(s, metric, id, mode) {
  const seg = segsOf(s, metric);
  if (!seg || seg[id] == null) return 0;
  if (mode === 'kg') {
    const mx = Math.max(...Object.values(seg));
    return mx ? seg[id] / mx : 0;
  }
  const fat = segsOf(s, 'fat'), mus = segsOf(s, 'muscle');
  if (!fat || !mus || fat[id] == null || mus[id] == null) return 0;
  const whole = fat[id] + mus[id];
  return whole ? seg[id] / whole : 0;
}

const yOf = (r, l) => r.b - (r.b - r.t) * l;

// --- the svg ----------------------------------------------------------------

function svgSegments(s, prev, metric, mode, sel) {
  const col = COLOR[metric];
  const ghost = mode === 'change' && prev && hasSegments(prev);
  let defs = '<defs>' + REGIONS.map(r => `<clipPath id="bm-${r.id}"><path d="${r.d}"/></clipPath>`).join('') + '</defs>';
  let g = '<ellipse class="bm-head" cx="100" cy="36" rx="19" ry="22"/>';

  // calibrated scale
  g += `<line class="bm-tick" x1="13" y1="${RULER_TOP}" x2="13" y2="${RULER_BOT}"/>`;
  [0, 25, 50, 75, 100].forEach(p => {
    const y = RULER_BOT - (RULER_BOT - RULER_TOP) * p / 100;
    g += `<line class="bm-tick" x1="9" y1="${y}" x2="17" y2="${y}"/>` +
         `<text class="bm-ax" x="6" y="${y + 3}" text-anchor="end">${p}</text>`;
  });

  REGIONS.forEach(r => g += `<path class="bm-base" d="${r.d}"/>`);

  // label positions, spaced per side so two waterlines never collide
  const lanes = { l: [], r: [] };
  REGIONS.forEach(r => lanes[r.side].push({ r, y: yOf(r, level(s, metric, r.id, mode)) }));
  const ly = {};
  for (const side of ['l', 'r']) {
    const a = lanes[side].sort((p, q) => p.y - q.y);
    for (let k = 1; k < a.length; k++) if (a[k].y - a[k - 1].y < 12) a[k].y = a[k - 1].y + 12;
    a.forEach(o => ly[o.r.id] = o.y);
  }

  REGIONS.forEach((r, i) => {
    const seg = segsOf(s, metric);
    if (!seg || seg[r.id] == null) return;
    const y = yOf(r, level(s, metric, r.id, mode));
    const on = sel === r.id, dim = sel && !on;
    g += `<g clip-path="url(#bm-${r.id})" style="opacity:${dim ? .32 : 1}">` +
           `<rect class="bm-fill" x="0" y="0" width="200" height="410" fill="${col}" opacity="${on ? .5 : .34}"` +
           ` style="transition-delay:${i * 45}ms;transform:translateY(${y}px)"/>` +
           `<rect class="bm-fill" x="0" y="0" width="200" height="2" fill="${col}"` +
           ` style="transition-delay:${i * 45}ms;transform:translateY(${y}px)"/>`;
    if (ghost) {
      const gy = yOf(r, level(prev, metric, r.id, mode));
      g += `<rect class="bm-fill bm-ghost" x="0" y="0" width="200" height="1.5"` +
           ` style="transition-delay:${i * 45}ms;transform:translateY(${gy}px)"/>`;
    }
    g += '</g>';

    const lx = r.side === 'l' ? 21 : 179;
    const tx = r.side === 'l' ? 19 : 181;
    const anc = r.side === 'l' ? 'end' : 'start';
    g += `<polyline class="bm-lead" points="${r.cx},${y} ${lx},${y} ${lx},${ly[r.id]}"/>` +
         `<text class="bm-val${on ? ' on' : ''}" x="${tx}" y="${ly[r.id] + 3}" text-anchor="${anc}">${f1(seg[r.id])}</text>`;
  });

  REGIONS.forEach(r => g += `<path class="bm-edge" d="${r.d}"/>`);
  // articulation, over the fill: midline and knees only
  g += '<path class="bm-detail" d="M100,128 L100,204"/>' +
       '<path class="bm-detail" d="M79,297 C84,300 88,300 93,297"/>' +
       '<path class="bm-detail" d="M107,297 C112,300 116,300 121,297"/>';
  REGIONS.forEach(r => g += `<rect class="bm-hit" data-act="bm-pick" data-id="${r.id}"` +
    ` x="${r.hit[0]}" y="${r.hit[1]}" width="${r.hit[2]}" height="${r.hit[3]}"/>`);
  return `<svg class="bm-svg" viewBox="0 0 200 410" role="img" aria-label="Segmental body map">${defs}${g}</svg>`;
}

function svgWater(s) {
  // Boditrax measures no per-limb water, so the body is tinted rather than
  // filled: a level here would claim the water sits in the legs.
  const shapes = REGIONS.map(r => `<path d="${r.d}"/>`).join('') +
    '<ellipse cx="100" cy="36" rx="19" ry="22"/>';
  return '<svg class="bm-svg" viewBox="0 0 200 410" role="img" aria-label="Total body water">' +
    `<defs><clipPath id="bm-body">${shapes}</clipPath></defs>` +
    `<g clip-path="url(#bm-body)"><rect x="0" y="0" width="200" height="410" fill="${COLOR.water}" opacity=".42"/></g>` +
    REGIONS.map(r => `<path class="bm-edge" d="${r.d}"/>`).join('') +
    '<ellipse class="bm-head" cx="100" cy="36" rx="19" ry="22"/></svg>';
}

// --- the card ---------------------------------------------------------------

const seg = (act, cur, opts) => '<div class="bm-seg">' + opts.map(([v, lab]) =>
  `<button class="${v === cur ? 'on' : ''}" data-act="${act}" data-v="${v}">${lab}</button>`).join('') + '</div>';

export function bodyMapCard(scan, prev, st) {
  if (!hasSegments(scan)) return '';
  const metric = st.metric || 'fat', mode = st.mode || 'share', sel = st.sel || null;
  const water = metric === 'water';
  const total = water ? scan.waterMassKg
    : metric === 'fat' ? scan.fatMassKg : scan.muscleMassKg;
  const segv = segsOf(scan, metric);

  let heroCap, heroVal, heroSub;
  if (!water && sel && segv && segv[sel] != null) {
    const r = REGIONS.find(x => x.id === sel);
    const fat = segsOf(scan, 'fat'), mus = segsOf(scan, 'muscle');
    const share = fat && mus ? segv[sel] / (fat[sel] + mus[sel]) * 100 : null;
    heroCap = r.label + ' — ' + NAME[metric];
    heroVal = f1(segv[sel]);
    heroSub = (share != null ? f1(share) + '% of this region · ' : '') +
              Math.round(segv[sel] / total * 100) + '% of total ' + NAME[metric];
  } else {
    heroCap = 'Total ' + NAME[metric] + (water ? '' : ' mass');
    heroVal = total != null ? f1(total) : '—';
    heroSub = total != null && scan.weightKg
      ? f1(total / scan.weightKg * 100) + '% of bodyweight' : '';
  }

  let rows = '';
  if (water) {
    const w = scan.water || {};
    const tot = scan.waterMassKg || ((w.intracellular || 0) + (w.extracellular || 0));
    const ratio = tot ? w.extracellular / tot : null;
    rows = '<div class="bm-bar">' +
      `<span style="flex:${w.intracellular || 0}"></span>` +
      `<span class="dim" style="flex:${w.extracellular || 0}"></span></div>` +
      '<div class="bm-rows">' +
      row('Intracellular', w.intracellular, tot ? f1(w.intracellular / tot * 100) + '%' : '') +
      row('Extracellular', w.extracellular, tot ? f1(w.extracellular / tot * 100) + '%' : '') +
      '</div>' +
      (ratio != null ? '<div class="tiny dim" style="margin-top:8px">No per-limb water is measured, so the ' +
        'body is tinted rather than filled. The extracellular ratio (' + ratio.toFixed(3) +
        ') is a number to watch across scans, not a verdict.</div>' : '');
  } else if (segv) {
    const ranked = REGIONS.filter(r => segv[r.id] != null)
                          .sort((a, b) => segv[b.id] - segv[a.id]);
    rows = '<div class="bm-rows">' + ranked.map(r => {
      const v = segv[r.id];
      let right = '';
      if (mode === 'kg') right = Math.round(v / total * 100) + '% of total';
      else if (mode === 'share') {
        const fat = segsOf(scan, 'fat'), mus = segsOf(scan, 'muscle');
        right = fat && mus ? f1(v / (fat[r.id] + mus[r.id]) * 100) + '%' : '';
      } else {
        const p = segsOf(prev, metric);
        right = p && p[r.id] != null ? signed(v - p[r.id]) + ' kg' : '—';
      }
      return row(r.label, v, right, r.id, r.id === sel, COLOR[metric]);
    }).join('') + '</div>';
  }

  const note = water ? ''
    : mode === 'change'
      ? (prev ? 'The pale line marks the level at the previous scan.' : 'No earlier scan to compare with yet.')
      : mode === 'share'
        ? 'Fill is this region\u2019s ' + NAME[metric] + ' as a share of its own fat plus muscle, so a leg and an arm compare fairly.'
        : 'Fill is each region\u2019s mass against the largest region.';

  return '<div class="card bm">' +
    seg('bm-metric', metric, [['fat', 'Fat'], ['muscle', 'Muscle'], ['water', 'Water']]) +
    '<div class="bm-hero"><div class="bm-cap">' + heroCap + '</div>' +
      '<div class="bm-val"><span class="num">' + heroVal + '</span><em>kg</em></div>' +
      '<div class="bm-sub">' + heroSub + '</div></div>' +
    '<div class="bm-stage">' + (water ? svgWater(scan) : svgSegments(scan, prev, metric, mode, sel)) + '</div>' +
    (water ? '' : seg('bm-mode', mode, [['kg', 'Kilograms'], ['share', 'Share'], ['change', 'Change']])) +
    rows +
    (note ? '<div class="tiny dim" style="margin-top:8px">' + note + '</div>' : '') +
    '<div class="tiny dim" style="margin-top:4px">Left and right are yours, not the screen\u2019s.' +
      (isPrePlan(scan) ? ' This scan predates the program.' : '') + '</div>' +
  '</div>';
}

function signed(d) {
  const r = Math.round(d * 10) / 10;
  return (r > 0 ? '+' : r < 0 ? '\u2212' : '') + Math.abs(r).toFixed(1);
}

function row(label, value, right, id, on, col) {
  return '<div class="bm-row' + (on ? ' on' : '') + '"' +
    (id ? ' data-act="bm-pick" data-id="' + id + '"' : '') + '>' +
    '<span class="bm-nm">' + (col ? '<i style="background:' + col + '"></i>' : '') + label + '</span>' +
    '<span class="bm-a num">' + (value == null ? '—' : f1(value)) + ' kg</span>' +
    '<span class="bm-b num">' + right + '</span></div>';
}
