// Hand-drawn SVG charts. No library: see docs/DECISIONS.md D29.
// Rules enforced here: one y-axis, thin marks, recessive grid, 4px rounded
// bar tops, 2px lines, >=8px markers, selective labels, tooltip on every mark.
import { esc, n } from './ui.js';

const W = 340;                    // viewBox width; scales to container
const COL = { signal: '#3D8BFD', ember: '#E8743B', dim: '#5E676F' };

function path(pts) {
  return pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
}

function niceBounds(lo, hi) {
  if (!isFinite(lo) || !isFinite(hi)) return [0, 1];
  if (lo === hi) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.12;
  return [lo - pad, hi + pad];
}

// ---- the goal gauge: a ticked 180 degree dial -------------------------------

export function gauge(pct, { r = 86, stroke = 9 } = {}) {
  const p = Math.max(0, Math.min(1, pct || 0));
  const cx = r + stroke, cy = r + stroke, w = (r + stroke) * 2, h = r + stroke * 2 + 6;
  const arc = (from, to) => {
    const a0 = Math.PI * (1 + from), a1 = Math.PI * (1 + to);
    const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const large = (to - from) > 0.5 ? 1 : 0;
    return 'M' + x0.toFixed(1) + ' ' + y0.toFixed(1) +
           ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1);
  };
  let ticks = '';
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (1 + i / 10);
    const inner = r - stroke - 4, outer = r - stroke - (i % 5 === 0 ? 11 : 7);
    ticks += '<line x1="' + (cx + inner * Math.cos(a)).toFixed(1) +
             '" y1="' + (cy + inner * Math.sin(a)).toFixed(1) +
             '" x2="' + (cx + outer * Math.cos(a)).toFixed(1) +
             '" y2="' + (cy + outer * Math.sin(a)).toFixed(1) +
             '" stroke="' + (i / 10 <= p ? COL.signal : '#333C44') +
             '" stroke-width="' + (i % 5 === 0 ? 2 : 1.2) + '" stroke-linecap="round"/>';
  }
  return '<svg class="gauge" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '">' +
    '<path d="' + arc(0, 1) + '" stroke="#262D33" stroke-width="' + stroke + '" fill="none" stroke-linecap="round"/>' +
    (p > 0.002 ? '<path d="' + arc(0, p) + '" stroke="' + COL.signal + '" stroke-width="' + stroke +
      '" fill="none" stroke-linecap="round" style="stroke-dasharray:' + (Math.PI * r) +
      ';stroke-dashoffset:0"/>' : '') +
    ticks + '</svg>';
}

// ---- line chart ------------------------------------------------------------
// series: [{ name, color, points: [{d: 'YYYY-MM-DD', y}], dots, raw }]
export function lineChart(series, opts = {}) {
  const H = opts.height || 150;
  const padL = 30, padR = 12, padT = 12, padB = 20;
  // one point is not a line: drop thin series so their end-labels cannot
  // collide with the axis, and say so plainly if nothing survives
  series = series.filter(s => s.points.filter(p => p.y != null).length >= 2);
  const all = series.flatMap(s => s.points).filter(p => p.y != null);
  if (!series.length || all.length < 2) return emptyChart(opts.emptyText || 'Not enough data yet');

  const xs = all.map(p => +new Date(p.d));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let lo = Math.min(...all.map(p => p.y)), hi = Math.max(...all.map(p => p.y));
  if (opts.band) { lo = Math.min(lo, ...opts.band.map(b => b.lo)); hi = Math.max(hi, ...opts.band.map(b => b.hi)); }
  [lo, hi] = niceBounds(lo, hi);

  const X = d => padL + ((+new Date(d) - x0) / (x1 - x0 || 1)) * (W - padL - padR);
  const Y = v => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);

  let g = '';
  for (let i = 0; i <= 3; i++) {
    const v = lo + (hi - lo) * i / 3, y = Y(v);
    g += '<line class="grid" x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '"/>' +
         '<text x="' + (padL - 5) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + n(v, opts.dp == null ? 1 : opts.dp) + '</text>';
  }

  let bandSvg = '';
  if (opts.band && opts.band.length > 1) {
    const top = opts.band.map(b => [X(b.d), Y(b.hi)]);
    const bot = opts.band.slice().reverse().map(b => [X(b.d), Y(b.lo)]);
    bandSvg = '<path d="' + path(top.concat(bot)) + 'Z" fill="' + COL.signal + '" opacity=".10"/>';
  }

  let marks = '';
  series.forEach(s => {
    const col = s.color || COL.signal;
    const pts = s.points.filter(p => p.y != null).sort((a, b) => a.d < b.d ? -1 : 1);
    if (s.raw) {
      marks += pts.map(p => '<circle cx="' + X(p.d).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) +
        '" r="1.8" fill="' + COL.dim + '"/>').join('');
      return;
    }
    marks += '<path d="' + path(pts.map(p => [X(p.d), Y(p.y)])) + '" fill="none" stroke="' + col +
             '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"' +
             (s.dash ? ' stroke-dasharray="4 4"' : '') + '/>';
    if (pts.length <= 40) {
      marks += pts.map(p => '<circle cx="' + X(p.d).toFixed(1) + '" cy="' + Y(p.y).toFixed(1) +
        '" r="4" fill="' + col + '" stroke="#1C2126" stroke-width="2" data-tip="' +
        esc((s.name ? s.name + ' · ' : '') + n(p.y, opts.dp == null ? 1 : opts.dp) +
            (opts.unit || '') + ' — ' + p.d) + '"/>').join('');
    }
    // name at the line end, so identity never rests on colour alone
    if (s.name && pts.length) {
      const last = pts[pts.length - 1];
      marks += '<text x="' + (X(last.d) - 2).toFixed(1) + '" y="' + (Y(last.y) - 9).toFixed(1) +
               '" text-anchor="end" fill="' + col + '" style="font-weight:600">' + esc(s.name) + '</text>';
    }
  });

  const fd = d => { const t = new Date(d); return t.getDate() + '/' + (t.getMonth() + 1); };
  const xl = '<text x="' + padL + '" y="' + (H - 5) + '">' + fd(new Date(x0)) + '</text>' +
             '<text x="' + (W - padR) + '" y="' + (H - 5) + '" text-anchor="end">' + fd(new Date(x1)) + '</text>';

  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="height:' + H + 'px">' +
    bandSvg + g + marks + xl + '</svg>';
}

// ---- bar chart -------------------------------------------------------------
// bars: [{ label, value, tip }]
export function barChart(bars, opts = {}) {
  const H = opts.height || 130;
  const padL = 26, padR = 8, padT = 10, padB = 18;
  if (!bars.length) return emptyChart(opts.emptyText || 'Nothing logged yet');
  const max = Math.max(opts.target || 0, ...bars.map(b => b.value || 0), 1);
  const hi = max * 1.12;
  const bw = (W - padL - padR) / bars.length;
  const col = opts.color || COL.signal;
  const Y = v => padT + (1 - v / hi) * (H - padT - padB);
  const base = H - padB;

  let g = '';
  for (let i = 0; i <= 2; i++) {
    const v = hi * i / 2, y = Y(v);
    g += '<line class="grid" x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '"/>' +
         '<text x="' + (padL - 5) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end">' + n(v, 0) + '</text>';
  }
  if (opts.target) {
    g += '<line x1="' + padL + '" y1="' + Y(opts.target).toFixed(1) + '" x2="' + (W - padR) +
         '" y2="' + Y(opts.target).toFixed(1) + '" stroke="' + COL.dim + '" stroke-width="1" stroke-dasharray="3 3"/>';
  }

  const marks = bars.map((b, i) => {
    const v = b.value || 0;
    const x = padL + i * bw + 1, w = Math.max(2, bw - 3);
    const h = Math.max(0, base - Y(v));
    const r = Math.min(4, w / 2, h);
    const y = base - h;
    const d = h <= 0.5 ? '' :
      'M' + x + ' ' + base + ' L' + x + ' ' + (y + r) +
      ' Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y +
      ' L' + (x + w - r) + ' ' + y + ' Q' + (x + w) + ' ' + y + ' ' + (x + w) + ' ' + (y + r) +
      ' L' + (x + w) + ' ' + base + 'Z';
    return (d ? '<path d="' + d + '" fill="' + col + '"/>' : '') +
      '<rect x="' + x + '" y="' + padT + '" width="' + w + '" height="' + (base - padT) +
      '" fill="transparent" data-tip="' + esc(b.tip || (b.label + ': ' + n(v, 0))) + '"/>' +
      (b.label && (bars.length <= 8 || i % Math.ceil(bars.length / 7) === 0)
        ? '<text x="' + (x + w / 2) + '" y="' + (H - 5) + '" text-anchor="middle">' + esc(b.label) + '</text>' : '');
  }).join('');

  return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" style="height:' + H + 'px">' +
    g + marks + '</svg>';
}

function emptyChart(text) {
  return '<div class="empty small" style="padding:18px 0">' + esc(text) + '</div>';
}

export function dataTable(headers, rows) {
  if (!rows.length) return '';
  return '<details class="data"><summary>Show data</summary><table class="data"><thead><tr>' +
    headers.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></details>';
}
