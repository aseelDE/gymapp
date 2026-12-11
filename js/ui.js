// Small DOM + chrome helpers. Views return HTML strings; handlers are delegated.

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function n(v, dp = 0) {
  if (v == null || !isFinite(v)) return '—';
  return v.toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp });
}
export const kg = (v, dp = 1) => n(v, dp);
export function signed(v, dp = 1, unit = '') {
  if (v == null || !isFinite(v)) return '—';
  const s = v > 0 ? '+' : v < 0 ? '−' : '';
  return s + n(Math.abs(v), dp) + unit;
}
export const num = (v, cls = '') => '<span class="num ' + cls + '">' + v + '</span>';

// Filled twins of the tab icons: the active tab solidifies, so identity never
// rests on colour alone.
export const ICON_FILL = {
  today: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6.5 3a1 1 0 0 1 1 1v1h9V4a1 1 0 1 1 2 0v1.1A3.4 3.4 0 0 1 21 8.5V9H3v-.5A3.4 3.4 0 0 1 5.5 5.1V4a1 1 0 0 1 1-1zM3 10.8h18v6.9A3.3 3.3 0 0 1 17.7 21H6.3A3.3 3.3 0 0 1 3 17.7z"/></svg>',
  workout: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9.6a1 1 0 0 1 2 0v4.8a1 1 0 1 1-2 0zM19 9.6a1 1 0 1 1 2 0v4.8a1 1 0 1 1-2 0zM6.2 7a1.2 1.2 0 0 1 1.2 1.2V11h9.2V8.2a1.2 1.2 0 1 1 2.4 0v7.6a1.2 1.2 0 1 1-2.4 0V13H7.4v2.8a1.2 1.2 0 1 1-2.4 0V8.2A1.2 1.2 0 0 1 6.2 7z"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 2.6a.9.9 0 0 1 .9.9v4.2h.8V3.5a.9.9 0 1 1 1.8 0v4.2h.8V3.5a.9.9 0 1 1 1.8 0V8a3 3 0 0 1-2.3 2.9V20a1.2 1.2 0 1 1-2.4 0v-9.1A3 3 0 0 1 5.1 8V3.5a.9.9 0 0 1 .9-.9zM17.9 2.6c1.9.8 3 2.9 3 5.4 0 2.3-1 4.1-2.6 4.8V20a1.2 1.2 0 1 1-2.4 0V3.7c0-.8.4-1.4 2-1.1z"/></svg>',
  body: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="4.7" r="2.6"/><path d="M12 8.2c.5 0 .9.2 1.2.5l3.6 1.6a1.1 1.1 0 1 1-.9 2l-2.7-1.2v2.6l2.7 6.1a1.2 1.2 0 1 1-2.2 1L11.9 16l-1.8 4.8a1.2 1.2 0 1 1-2.2-1l2.7-6.1v-2.6l-2.7 1.2a1.1 1.1 0 1 1-.9-2l3.6-1.6c.3-.3.8-.5 1.4-.5z"/></svg>',
  progress: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="12.5" width="2.4" height="8" rx="1.2"/><rect x="8.4" y="5.6" width="2.4" height="14.9" rx="1.2"/><rect x="13.8" y="9.6" width="2.4" height="10.9" rx="1.2"/><rect x="19.2" y="8" width="2.4" height="12.5" rx="1.2"/></svg>'
};

export const ICON = {
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M8 3.2v3.4M16 3.2v3.4M3.5 10h17"/></svg>',
  workout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 9v6M7 7.5v9M17 7.5v9M20 9v6M7 12h10"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 3v8.5M4.6 3v4a2.4 2.4 0 0 0 4.8 0v-4M7 11.5V21M16.5 21V3.6c2 .6 3.2 2.4 3.2 4.6s-1.2 3.7-3.2 4.2"/></svg>',
  body: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="5" r="2.3"/><path d="M12 9v5.5M12 9 7.5 11M12 9l4.5 2M12 14.5 9 21M12 14.5 15 21"/></svg>',
  progress: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 19.5V13M9.3 19.5V6.5M14.7 19.5v-9M20 19.5V9"/></svg>',
  gear: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.9"/><path d="M19.1 14.4a1.6 1.6 0 0 0 .32 1.77l.06.06a1.9 1.9 0 1 1-2.7 2.7l-.05-.06a1.6 1.6 0 0 0-1.78-.32 1.6 1.6 0 0 0-.97 1.46v.17a1.9 1.9 0 1 1-3.81 0v-.09a1.6 1.6 0 0 0-1.05-1.46 1.6 1.6 0 0 0-1.77.32l-.06.06a1.9 1.9 0 1 1-2.7-2.7l.06-.06a1.6 1.6 0 0 0 .32-1.77 1.6 1.6 0 0 0-1.46-.97h-.17a1.9 1.9 0 0 1 0-3.81h.09a1.6 1.6 0 0 0 1.46-1.05 1.6 1.6 0 0 0-.32-1.77l-.06-.06a1.9 1.9 0 1 1 2.7-2.7l.06.06a1.6 1.6 0 0 0 1.77.32h.08a1.6 1.6 0 0 0 .97-1.46v-.17a1.9 1.9 0 1 1 3.81 0v.09a1.6 1.6 0 0 0 .97 1.46 1.6 1.6 0 0 0 1.78-.32l.05-.06a1.9 1.9 0 1 1 2.7 2.7l-.06.06a1.6 1.6 0 0 0-.32 1.77v.08a1.6 1.6 0 0 0 1.46.97h.17a1.9 1.9 0 0 1 0 3.81h-.09a1.6 1.6 0 0 0-1.46.97z"/></svg>',
  chev: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
  plus: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  x: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  trash: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13"/></svg>'
};

// ---- sheet -----------------------------------------------------------------

let openSheet = null;

export function sheet(title, body, opts = {}) {
  closeSheet();
  const scrim = el('<div class="scrim"></div>');
  const node = el(
    '<div class="sheet" role="dialog" aria-modal="true">' +
      '<div class="grabber"></div>' +
      (title ? '<h3>' + esc(title) + '</h3>' : '') +
      '<div class="sheet-body"></div>' +
    '</div>');
  node.querySelector('.sheet-body').innerHTML = body;
  document.body.append(scrim, node);
  requestAnimationFrame(() => { scrim.classList.add('in'); node.classList.add('in'); });
  scrim.addEventListener('click', () => closeSheet());
  openSheet = { scrim, node, onClose: opts.onClose };
  if (opts.onMount) opts.onMount(node);
  return node;
}

export function closeSheet() {
  if (!openSheet) return;
  const { scrim, node, onClose } = openSheet;
  openSheet = null;
  scrim.classList.remove('in'); node.classList.remove('in');
  setTimeout(() => { scrim.remove(); node.remove(); }, 400);
  if (onClose) onClose();
}

export const sheetIsOpen = () => !!openSheet;

// ---- toast -----------------------------------------------------------------

let toastTimer = null;

export function toast(msg, action) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const node = el('<div class="toast"><span class="grow">' + esc(msg) + '</span></div>');
  if (action) {
    const b = el('<button type="button">' + esc(action.label) + '</button>');
    b.addEventListener('click', () => { node.remove(); action.fn(); });
    node.append(b);
  }
  document.body.append(node);
  requestAnimationFrame(() => node.classList.add('in'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    node.classList.remove('in');
    setTimeout(() => node.remove(), 300);
  }, action ? 5200 : 2600);
}

// ---- tooltip ---------------------------------------------------------------

let tip = null;

export function showTip(x, y, html) {
  if (!tip) { tip = el('<div class="tipbox"></div>'); document.body.append(tip); }
  tip.innerHTML = html;
  tip.classList.add('in');
  const r = tip.getBoundingClientRect();
  let left = x - r.width / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - r.width - 8));
  tip.style.left = left + 'px';
  tip.style.top = Math.max(8, y - r.height - 12) + 'px';
}
export function hideTip() { if (tip) tip.classList.remove('in'); }

// Wire a chart's marks: any [data-tip] inside gets a tap/hover tooltip.
export function wireTips(root) {
  root.querySelectorAll('[data-tip]').forEach(m => {
    const show = ev => {
      const r = m.getBoundingClientRect();
      showTip(r.left + r.width / 2, r.top, m.getAttribute('data-tip'));
      ev.stopPropagation();
    };
    m.addEventListener('pointerenter', show);
    m.addEventListener('pointerdown', show);
    m.addEventListener('pointerleave', hideTip);
  });
}
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('[data-tip]')) hideTip();
}, true);

// ---- misc ------------------------------------------------------------------

export function animateCount(node, to, dp = 0) {
  const from = parseFloat(String(node.textContent).replace(/[^\d.-]/g, '')) || 0;
  if (!isFinite(to) || Math.abs(to - from) < 0.05) { node.textContent = n(to, dp); return; }
  const t0 = performance.now(), dur = 420;
  (function step(t) {
    const k = Math.min(1, (t - t0) / dur);
    const e = 1 - Math.pow(1 - k, 3);
    node.textContent = n(from + (to - from) * e, dp);
    if (k < 1) requestAnimationFrame(step);
  })(performance.now());
}

export function confirmSheet(title, message, confirmLabel, fn) {
  sheet(title,
    '<p class="muted small" style="margin:0 0 16px">' + esc(message) + '</p>' +
    '<button class="btn block danger" data-act="confirm-yes">' + esc(confirmLabel) + '</button>' +
    '<button class="btn block ghost" style="margin-top:8px" data-act="sheet-close">Cancel</button>',
    { onMount(node) {
        node.querySelector('[data-act="confirm-yes"]').addEventListener('click', () => {
          closeSheet(); fn();
        });
        node.querySelector('[data-act="sheet-close"]').addEventListener('click', () => closeSheet());
      } });
}
