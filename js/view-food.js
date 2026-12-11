import { db, save, newId, food, dayRow } from './store.js';
import * as C from './calc.js';
import { num, n, esc, ICON, sheet, closeSheet, toast } from './ui.js';
import { state } from './app.js';

const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'];
const date = () => state.ctx.foodDate || C.today();

function meal(slot, create) {
  let m = db.meals.find(x => x.date === date() && x.slot === slot);
  if (!m && create) {
    m = { id: newId('m', date()), date: date(), slot, homeCooked: true, note: '', items: [] };
    db.meals.push(m);
  }
  return m || null;
}

function itemKcal(it) {
  const f = food(it.foodId);
  return f ? f.kcalPerUnit * it.qty : 0;
}
function itemProtein(it) {
  const f = food(it.foodId);
  return f ? f.proteinPerUnit * it.qty : 0;
}

function header() {
  const t = C.targets();
  const tot = C.mealTotals(date());
  const bar = (v, max, cls) => {
    const pct = Math.min(100, max ? v / max * 100 : 0);
    return '<div class="meter ' + cls + (v > max * 1.05 ? ' over' : '') + '"><i style="width:' + pct + '%"></i></div>';
  };
  return '<div class="card">' +
    '<div class="row between"><div class="small muted">Calories</div>' +
      '<div class="small">' + num(n(tot.kcal, 0)) + ' / ' + num(t.kcal) + '</div></div>' +
    bar(tot.kcal, t.kcal, '') +
    '<div class="row between" style="margin-top:12px"><div class="small muted">Protein</div>' +
      '<div class="small">' + num(n(tot.protein, 0)) + ' / ' + num(t.protein) + ' g</div></div>' +
    bar(tot.protein, t.protein, 'ember') +
    '<div class="tiny dim" style="margin-top:10px">' +
      'fat floor ' + num(t.fatFloor) + ' g · carbs about ' + num(n(t.carbs, 0)) + ' g' +
      (t.tdee.source === 'measured' ? ' · from your measured TDEE' :
       t.bmr.source === 'scan' ? ' · from your scan BMR' : ' · estimated until your first scan') +
    '</div></div>';
}

function dateStrip() {
  const d = date();
  return '<div class="row between card flat">' +
    '<button class="btn sm ghost" data-act="day-prev">‹</button>' +
    '<div style="text-align:center"><div style="font-weight:600">' + C.prettyDate(d) + '</div>' +
      (d === C.today() ? '<div class="tiny dim">today</div>' : '<button class="tiny" data-act="day-today" style="color:var(--signal)">jump to today</button>') +
    '</div>' +
    '<button class="btn sm ghost" data-act="day-next"' + (d >= C.today() ? ' disabled' : '') + '>›</button>' +
  '</div>';
}

function slotBlock(slot) {
  const m = meal(slot);
  const items = m ? m.items : [];
  const kc = items.reduce((a, it) => a + itemKcal(it), 0);
  const pr = items.reduce((a, it) => a + itemProtein(it), 0);
  return '<div class="card">' +
    '<div class="row between">' +
      '<div style="font-weight:600;text-transform:capitalize">' + slot + '</div>' +
      '<div class="small muted">' + (items.length ? num(n(kc, 0)) + ' kcal · ' + num(n(pr, 0)) + ' g' : '') + '</div>' +
    '</div>' +
    (items.length ? '<div style="margin-top:8px">' + items.map((it, j) => {
      const f = food(it.foodId);
      return '<div class="row" style="gap:8px;margin-bottom:6px">' +
        '<div class="grow ellip small">' + esc(f ? f.name : 'removed food') + '</div>' +
        '<input class="num" type="number" inputmode="decimal" step="any" style="width:76px;padding:7px 8px;' +
          'background:var(--g-900);border:1px solid var(--hair-2);border-radius:9px;text-align:right" ' +
          'data-qty="' + slot + '" data-j="' + j + '" value="' + it.qty + '">' +
        '<span class="tiny dim" style="width:34px">' + esc(f ? f.unit : '') + '</span>' +
        '<button class="btn sm ghost" data-act="del-item" data-slot="' + slot + '" data-j="' + j + '">' + ICON.x + '</button>' +
      '</div>';
    }).join('') + '</div>' : '') +
    '<div class="row between" style="margin-top:8px">' +
      '<button class="btn sm ghost" data-act="add-item" data-slot="' + slot + '">' + ICON.plus + ' food</button>' +
      (m ? '<button class="chip sm soft' + (m.homeCooked ? ' on' : '') + '" data-act="home" data-slot="' + slot + '">' +
        (m.homeCooked ? '✓ ' : '') + 'cooked at home</button>' : '') +
    '</div></div>';
}

function dailyBlock() {
  const r = dayRow(date()) || {};
  const bw = db.bodyweight.find(b => b.date === date());
  const t = C.targets();
  return '<div class="card">' +
    '<div class="sec-h" style="margin:0 0 10px">Daily log</div>' +
    '<div class="grid2">' +
      '<label class="field"><span>Weight (kg)</span><input type="number" inputmode="decimal" step="0.1" data-dl="weight" value="' + (bw ? bw.kg : '') + '"></label>' +
      '<label class="field"><span>Steps (target ' + n(t.steps, 0) + ')</span><input type="number" inputmode="numeric" data-dl="steps" value="' + (r.steps ?? '') + '"></label>' +
      '<label class="field"><span>Band calories</span><input type="number" inputmode="numeric" data-dl="bandKcal" value="' + (r.bandKcal ?? '') + '"></label>' +
      '<label class="field"><span>Resting HR</span><input type="number" inputmode="numeric" data-dl="restingHr" value="' + (r.restingHr ?? '') + '"></label>' +
      '<label class="field"><span>Sleep (hours)</span><input type="number" inputmode="decimal" step="0.1" data-dl="sleepHours" value="' + (r.sleepHours ?? '') + '"></label>' +
    '</div>' +
    '<div class="tiny dim" style="margin-top:8px">Band calories are a trend only — they are never added to your food budget.</div>' +
  '</div>';
}

export default {
  title: () => 'Food',
  sub: () => C.longDate(date()),
  html() {
    return '<div class="stack">' + dateStrip() + header() +
      SLOTS.map(slotBlock).join('') + dailyBlock() + '</div>';
  },
  mount(root) {
    root.addEventListener('change', e => {
      const t = e.target;
      if (t.dataset.qty) {
        const m = meal(t.dataset.qty);
        if (m) { m.items[+t.dataset.j].qty = Math.max(0, +t.value || 0); save(); this.rerenderSoon(); }
      } else if (t.dataset.dl) {
        const f = t.dataset.dl;
        if (f === 'weight') {
          const v = t.value === '' ? null : +t.value;
          db.bodyweight = db.bodyweight.filter(b => b.date !== date());
          if (v) db.bodyweight.push({ date: date(), kg: v });
          db.bodyweight.sort((a, b) => a.date < b.date ? -1 : 1);
        } else {
          const row = dayRow(date(), true);
          row[f] = t.value === '' ? null : +t.value;
        }
        save();
      }
    });
    this.rerenderSoon = () => {
      const totals = C.mealTotals(date());
      const t = C.targets();
      const cards = root.querySelectorAll('.card');
      if (cards[1]) {
        cards[1].querySelectorAll('.meter i')[0].style.width =
          Math.min(100, totals.kcal / t.kcal * 100) + '%';
        cards[1].querySelectorAll('.meter i')[1].style.width =
          Math.min(100, totals.protein / t.protein * 100) + '%';
      }
    };
  },
  act(name, node, rerender) {
    switch (name) {
      case 'day-prev': state.ctx.foodDate = C.addDays(date(), -1); rerender(); break;
      case 'day-next': if (date() < C.today()) { state.ctx.foodDate = C.addDays(date(), 1); rerender(); } break;
      case 'day-today': state.ctx.foodDate = C.today(); rerender(); break;
      case 'home': {
        const m = meal(node.getAttribute('data-slot'), true);
        m.homeCooked = !m.homeCooked; save(); rerender(); break;
      }
      case 'del-item': {
        const m = meal(node.getAttribute('data-slot'));
        if (m) { m.items.splice(+node.getAttribute('data-j'), 1); save(); rerender(); }
        break;
      }
      case 'add-item': addItem(node.getAttribute('data-slot'), rerender); break;
    }
  }
};

function addItem(slot, rerender) {
  const list = () => db.foods.slice().sort((a, b) => a.name < b.name ? -1 : 1);
  const render = q => {
    const needle = q.trim().toLowerCase();
    const rows = list().filter(f => !needle || f.name.toLowerCase().includes(needle));
    return rows.length
      ? rows.map(f => '<button class="item" data-fid="' + f.id + '">' +
          '<div class="grow"><div class="t">' + esc(f.name) + '</div>' +
          '<div class="s">' + n(f.kcalPerUnit * (f.unit === 'piece' ? 1 : 100), 0) + ' kcal · ' +
          n(f.proteinPerUnit * (f.unit === 'piece' ? 1 : 100), 1) + ' g protein per ' +
          (f.unit === 'piece' ? 'piece' : '100 ' + f.unit) + '</div></div>' +
          '<span class="chev">' + ICON.plus + '</span></button>').join('')
      : '<div class="empty small">Nothing matches. Add it to your library below.</div>';
  };

  sheet('Add to ' + slot,
    '<label class="field"><input id="fsearch" placeholder="search your foods" autocomplete="off"></label>' +
    '<div class="list" id="fresults" style="margin-top:10px">' + render('') + '</div>' +
    '<button class="btn block ghost" style="margin-top:12px" id="fnew">' + ICON.plus + ' new food</button>',
    { onMount(node) {
        const input = node.querySelector('#fsearch');
        const results = node.querySelector('#fresults');
        input.addEventListener('input', () => { results.innerHTML = render(input.value); wire(); });
        const wire = () => results.querySelectorAll('[data-fid]').forEach(b =>
          b.addEventListener('click', () => {
            const f = food(b.getAttribute('data-fid'));
            const m = meal(slot, true);
            m.items.push({ foodId: f.id, qty: f.unit === 'piece' ? 1 : 100 });
            save(); closeSheet(); rerender();
          }));
        wire();
        node.querySelector('#fnew').addEventListener('click', () => newFood(slot, rerender));
      } });
}

function newFood(slot, rerender) {
  sheet('New food',
    '<label class="field"><span>Name</span><input id="nf-name" placeholder="e.g. grilled kebab"></label>' +
    '<label class="field" style="margin-top:10px"><span>Measured in</span>' +
      '<select id="nf-unit"><option value="g">grams</option><option value="ml">millilitres</option>' +
      '<option value="piece">pieces / servings</option></select></label>' +
    '<div class="grid2" style="margin-top:10px">' +
      '<label class="field"><span>kcal per <i id="nf-u1">100 g</i></span><input id="nf-kcal" type="number" inputmode="decimal"></label>' +
      '<label class="field"><span>protein (g) per <i id="nf-u2">100 g</i></span><input id="nf-pro" type="number" inputmode="decimal"></label>' +
    '</div>' +
    '<button class="btn primary block" style="margin-top:16px" id="nf-save">Save and add</button>',
    { onMount(node) {
        const unit = node.querySelector('#nf-unit');
        const sync = () => {
          const label = unit.value === 'piece' ? 'piece' : '100 ' + unit.value;
          node.querySelector('#nf-u1').textContent = label;
          node.querySelector('#nf-u2').textContent = label;
        };
        unit.addEventListener('change', sync); sync();
        node.querySelector('#nf-save').addEventListener('click', () => {
          const name = node.querySelector('#nf-name').value.trim();
          const kcal = +node.querySelector('#nf-kcal').value;
          const pro = +node.querySelector('#nf-pro').value;
          if (!name || !kcal) { toast('A name and a calorie figure are needed'); return; }
          const per = unit.value === 'piece' ? 1 : 100;
          const f = { id: newId('f', C.today()), name, unit: unit.value,
                      kcalPerUnit: kcal / per, proteinPerUnit: (pro || 0) / per };
          db.foods.push(f);
          if (slot) {
            const m = meal(slot, true);
            m.items.push({ foodId: f.id, qty: per });
          }
          save(); closeSheet(); rerender(); toast('Added to your library');
        });
      } });
}

export { newFood };
