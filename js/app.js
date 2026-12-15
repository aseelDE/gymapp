import { db, save, saveNow } from './store.js';
import * as C from './calc.js';
import { ICON, ICON_FILL, el, esc, wireTips, closeSheet, sheetIsOpen } from './ui.js';
import today from './view-today.js';
import workout from './view-workout.js';
import food from './view-food.js';
import body from './view-body.js';
import progress from './view-progress.js';
import settings from './view-settings.js';

const VIEWS = { today, workout, food, body, progress, settings };
const TABS = [
  ['today', 'Today', ICON.today],
  ['workout', 'Workout', ICON.workout],
  ['food', 'Food', ICON.food],
  ['body', 'Body', ICON.body],
  ['progress', 'Progress', ICON.progress]
];

// Tabs the user has switched off are not rendered and cannot be navigated to.
// TABS stays whole so the order is one list, not two.
const HIDEABLE = { food: () => db.prefs && db.prefs.showFood };
export const visibleTabs = () => TABS.filter(t => !HIDEABLE[t[0]] || HIDEABLE[t[0]]());

export const state = { view: 'today', ctx: {} };

export function go(view, ctx) {
  if (HIDEABLE[view] && !HIDEABLE[view]()) view = 'today';
  state.view = view;
  state.ctx = ctx || {};
  closeSheet();
  render();
  $main().scrollTop = 0;
}

// The tab bar is built once and never re-rendered: replacing the nodes would
// restart the pill at its new home instead of sliding it there.
let tabsBuilt = '';
function paintTabs() {
  const bar = $tabs();
  const tabs = visibleTabs();
  const sig = tabs.map(t => t[0]).join();
  if (tabsBuilt !== sig) {
    // Icons only. The name is still announced to assistive tech and shown on
    // a long press, it just no longer crowds the pill.
    bar.style.gridTemplateColumns = 'repeat(' + tabs.length + ', 1fr)';
    bar.innerHTML = '<span class="pill" id="tabpill"></span>' + tabs.map(t =>
      '<button class="tab" data-tab="' + t[0] + '" aria-label="' + t[1] + '" title="' + t[1] + '">' +
        '<span class="ico"><span class="out">' + t[2] + '</span>' +
        '<span class="fill">' + (ICON_FILL[t[0]] || t[2]) + '</span></span></button>').join('');
    tabsBuilt = sig;
    pillAt = null;          // the pill has no old home to slide from
  }
  const buttons = [...bar.querySelectorAll('.tab')];
  const i = tabs.findIndex(t => t[0] === state.view);
  buttons.forEach((b, k) => b.classList.toggle('on', k === i));
  movePill(buttons[i]);
}

let pillAt = null;
function movePill(target) {
  const pill = document.getElementById('tabpill');
  if (!pill) return;
  if (!target) { pill.style.opacity = '0'; return; }   // Settings owns no tab
  const bar = $tabs().getBoundingClientRect();
  const ico = (target.querySelector('.ico') || target).getBoundingClientRect();
  const padX = 15, padY = 9;
  const left = ico.left - bar.left - padX;
  const top = ico.top - bar.top - padY;
  const travelling = pillAt !== null && Math.abs(pillAt - left) > 1;
  pill.style.opacity = '1';
  pill.style.width = (ico.width + padX * 2) + 'px';
  pill.style.height = (ico.height + padY * 2) + 'px';
  pill.style.transform = 'translate(' + left + 'px,' + top + 'px)';
  if (travelling) {
    // squash and stretch: the pill leans into the direction it is moving
    pill.classList.add('travel');
    clearTimeout(movePill.t);
    movePill.t = setTimeout(() => pill.classList.remove('travel'), 240);
  }
  pillAt = left;
}

const $hdr = () => document.getElementById('hdr');
const $main = () => document.getElementById('main');
const $tabs = () => document.getElementById('tabs');

export function render() {
  const v = VIEWS[state.view] || VIEWS.today;
  const sub = v.sub ? v.sub() : '';
  $hdr().innerHTML =
    '<div class="hdr-row"><div class="grow">' +
      '<h1>' + esc(v.title()) + '</h1>' +
      (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') +
    '</div>' +
    '<button class="gear" data-act="go-settings" aria-label="Settings">' + ICON.gear + '</button></div>';
  $main().innerHTML = v.html();
  paintTabs();
  if (v.mount) v.mount($main());
  wireTips($main());
  $main().addEventListener('scroll', onScroll, { passive: true });
  syncHeader();
}

// a view that has no render handle of its own can ask for a redraw
document.addEventListener('gymapp:render', () => render());

document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { go(tab.getAttribute('data-tab')); return; }
  const a = e.target.closest('[data-act]');
  if (!a) return;
  const name = a.getAttribute('data-act');
  if (name === 'go-settings') return go('settings');
  if (name === 'go-workout') return go('workout');
  if (name === 'go-body') return go('body');
  if (name === 'go-food') return go('food');
  if (name === 'go-progress') return go('progress');
  if (name === 'sheet-close') return closeSheet();
  const v = VIEWS[state.view];
  if (v && v.act) v.act(name, a, render, e);
});

// Collapsing large title.
// Two guards, both load-bearing. The header never collapses on a page that is
// barely scrollable, and the thresholds differ going in and out: without either,
// collapsing changes the layout, the layout changes scrollY, and the header
// flickers between its two states forever.
let ticking = false;
function syncHeader() {
  ticking = false;
  const h = $hdr(), m = $main();
  const scrollable = m.scrollHeight - m.clientHeight;
  if (scrollable < 80) { h.classList.remove('stuck'); return; }
  const y = m.scrollTop;
  if (!h.classList.contains('stuck') && y > 28) h.classList.add('stuck');
  else if (h.classList.contains('stuck') && y < 10) h.classList.remove('stuck');
}
function onScroll() {
  if (!ticking) { ticking = true; requestAnimationFrame(syncHeader); }
}
addEventListener('resize', () => { syncHeader(); pillAt = null; paintTabs(); }, { passive: true });

addEventListener('pagehide', saveNow);
addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

// first run: mark rest days so the calendar reads correctly from day one
(function seedRest() {
  const start = db.profile.programStartDate, end = C.today();
  if (end < start) return;
  let d = start, touched = false;
  while (d <= end) {
    if (!C.isPlanned(d) && !db.attendance.some(a => a.date === d)) {
      db.attendance.push({ date: d, status: 'rest', reason: null }); touched = true;
    }
    d = C.addDays(d, 1);
  }
  if (touched) { db.attendance.sort((a, b) => a.date < b.date ? -1 : 1); save(); }
})();

C.rebuildBests();
render();

// ---- updates ---------------------------------------------------------------
// The service worker caches first, so a new version installs in the background
// but the page keeps running the modules it already loaded. On a desktop that
// resolves at the next reload; on an iPhone the home-screen app is resumed from
// memory rather than relaunched, so it could sit on an old build indefinitely.
// Two fixes: look for a new version every time the app comes back to the
// foreground, and reload once when one takes over. Data lives in localStorage,
// so a reload costs nothing -- except an open sheet, which we wait out.
if ('serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let pending = false, reloading = false;

  const applyUpdate = () => {
    if (!pending || reloading) return;
    if (document.querySelector('.sheet')) return;   // mid-entry: try again later
    reloading = true;
    location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return;    // first ever registration replaces nothing
    pending = true;
    applyUpdate();
  });

  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) return;
        applyUpdate();
        reg.update().catch(() => {});
      });
    }).catch(() => {});
  });

  // which build is actually running, for the About card
  if (window.caches) {
    caches.keys().then(keys => {
      const v = keys.find(k => k.startsWith('gymapp-'));
      if (v) window.__build = v.replace('gymapp-', '');
    }).catch(() => {});
  }
}
