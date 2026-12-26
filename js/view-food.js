import { db, save, newId, food, dayRow, box, addBoxes, eatBox, removeMeal } from './store.js';
import * as C from './calc.js';
import { num, n, esc, ICON, sheet, closeSheet, toast } from './ui.js';
import { state } from './app.js';

// Dinner is the only meal tracked (DECISIONS D63). Lunch is eaten at work and
// cannot be measured, so the screen shows dinner's own numbers and never a
// daily total against the calorie target: dinner alone would read as a day
// eaten at a third of the budget.
const SLOT = 'dinner';
const date = () => state.ctx.foodDate || C.today();

function dinner(create) {
  let m = db.meals.find(x => x.date === date() && x.slot === SLOT);
  if (!m && create) {
    m = { id: newId('m', date()), date: date(), slot: SLOT, homeCooked: false, note: '', items: [] };
    db.meals.push(m);
  }
  return m || null;
}

const macroLine = t => num(n(t.kcal, 0)) + ' kcal \u00b7 ' + num(n(t.protein, 0)) + ' g protein';

function dateStrip() {
  const d = date();
  return '<div class="row between card flat">' +
    '<button class="btn sm ghost" data-act="day-prev" aria-label="Previous day">\u2039</button>' +
    '<div style="text-align:center"><div style="font-weight:600">' + C.prettyDate(d) + '</div>' +
      (d === C.today() ? '<div class="tiny dim">today</div>' : '<button class="tiny" data-act="day-today" style="color:var(--signal)">jump to today</button>') +
    '</div>' +
    '<button class="btn sm ghost" data-act="day-next" aria-label="Next day"' + (d >= C.today() ? ' disabled' : '') + '>\u203a</button>' +
  '</div>';
}

// ---- dinner ----------------------------------------------------------------

function macroGrid(t) {
  const cell = (v, unit, k) => '<div class="mac"><div class="v num">' + n(v, 0) +
    '<small> ' + unit + '</small></div><div class="k">' + k + '</div></div>';
  return '<div class="macros">' +
    cell(t.kcal, 'kcal', 'energy') + cell(t.protein, 'g', 'protein') +
    cell(t.carbs, 'g', 'carbs') + cell(t.fat, 'g', 'fat') + '</div>';
}

const PORTIONS = [[1, 'All of it'], [0.75, '\u00be'], [0.5, '\u00bd']];

function loggedDinner(m) {
  const b = m.boxId ? box(m.boxId) : null;
  const t = C.itemsMacros(m.items);
  return '<div class="card">' +
    '<div class="row between"><div class="grow">' +
      '<div style="font-weight:600">Dinner</div>' +
      (b ? '<div class="small muted ellip">' + esc(C.boxLabel(b)) + '</div>' : '') +
    '</div>' +
    '<button class="btn sm ghost" data-act="del-dinner">' + (b ? 'Undo' : 'Clear') + '</button></div>' +
    macroGrid(t) +
    (b ? '<div class="chips" style="margin-top:12px">' + PORTIONS.map(p =>
      '<button class="chip portion' + ((m.portion || 1) === p[0] ? ' on' : '') + '" data-act="portion" data-p="' + p[0] + '">' +
        p[1] + '</button>').join('') + '</div>' : '') +
    '<div style="margin-top:12px">' + m.items.map((it, j) => {
      const f = food(it.foodId);
      return '<div class="row" style="gap:8px;margin-bottom:6px">' +
        '<div class="grow ellip small">' + esc(f ? f.name : 'removed food') + '</div>' +
        '<input class="num qty" type="number" inputmode="decimal" step="any" data-qty="' + j + '" value="' + +it.qty.toFixed(1) + '">' +
        '<span class="tiny dim" style="width:34px">' + esc(f ? f.unit : '') + '</span>' +
        (it.fromBox ? '<span style="width:44px"></span>'
          : '<button class="btn sm ghost" data-act="del-item" data-j="' + j + '" aria-label="Remove">' + ICON.x + '</button>') +
      '</div>';
    }).join('') + '</div>' +
    '<button class="btn sm ghost" style="margin-top:4px" data-act="add-item">' + ICON.plus + ' food</button>' +
  '</div>';
}

// Not yet logged: every box in the fridge is one tap away. No form, no sheet.
function pickDinner() {
  const stock = C.boxStock();
  return '<div class="card">' +
    '<div style="font-weight:600">Dinner</div>' +
    '<div class="small muted" style="margin-top:2px">' +
      (stock.length ? 'Tap the box you ate.' : 'No boxes in the fridge.') + '</div>' +
    (stock.length ? '<div class="list" style="margin-top:12px">' + stock.map(g =>
      '<button class="item" data-act="eat-box" data-id="' + g.ids[0] + '">' +
        '<div class="grow"><div class="t">' + esc(C.boxLabel(g.sample)) + '</div>' +
        '<div class="s">' + macroLine(C.boxMacros(g.sample)) + '</div></div>' +
        (g.ids.length > 1 ? '<span class="badge signal num">\u00d7' + g.ids.length + '</span>' : '') +
      '</button>').join('') + '</div>' : '') +
    '<button class="btn sm ghost block" style="margin-top:10px" data-act="add-item">Something else</button>' +
  '</div>';
}

// ---- this week -------------------------------------------------------------

function weekCard() {
  const w = C.boxWeek(date());
  const stock = C.boxStock();
  const left = stock.reduce((s, g) => s + g.ids.length, 0);
  const cur = db.mealPlan.currency || 'SAR';
  const tile = (k, v, unit) => '<div class="mac"><div class="v num">' + v +
    (unit ? '<small> ' + unit + '</small>' : '') + '</div><div class="k">' + k + '</div></div>';
  return '<div class="card">' +
    '<div class="row between"><div class="sec-h" style="margin:0">This week</div>' +
      '<div class="tiny dim">' + C.prettyDate(w.start) + ' \u2013 ' + C.prettyDate(w.end) + '</div></div>' +
    '<div class="macros">' +
      tile('bought', w.bought) + tile('eaten', w.eaten) + tile('in fridge', left) +
      tile(esc(cur) + ' spent', n(w.spend, 2)) +
    '</div>' +
    (stock.length ? '<div class="list" style="margin-top:12px">' + stock.map(g =>
      '<div class="item"><div class="grow"><div class="t small">' + esc(C.boxLabel(g.sample)) + '</div>' +
        '<div class="s">' + num(g.ids.length) + ' left \u00b7 bought ' + C.prettyDate(g.sample.boughtOn) + '</div></div>' +
        '<button class="btn sm ghost" data-act="box-out" data-id="' + g.ids[0] + '" aria-label="Remove a box">' + ICON.trash + '</button>' +
      '</div>').join('') + '</div>' : '') +
    '<button class="btn primary block" style="margin-top:12px" data-act="add-boxes">' + ICON.plus + ' Add boxes</button>' +
  '</div>';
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
    '<div class="tiny dim" style="margin-top:8px">Band calories are a trend only \u2014 they are never added to your food budget.</div>' +
  '</div>';
}

export default {
  title: () => 'Food',
  sub: () => C.longDate(date()),
  html() {
    const m = dinner();
    return '<div class="stack">' + dateStrip() +
      (m && m.items.length ? loggedDinner(m) : pickDinner()) +
      weekCard() + dailyBlock() +
      '<div class="tiny dim" style="text-align:center">Only dinner is tracked. Lunch at work is left out, ' +
        'so there is no daily total to judge.</div>' +
    '</div>';
  },
  mount(root) {
    // #main outlives every render, so the listener is attached once.
    if (root._foodWired) return;
    root._foodWired = true;
    root.addEventListener('change', e => {
      if (state.view !== 'food') return;
      const t = e.target;
      if (t.dataset.qty != null) {
        const m = dinner();
        if (m && m.items[+t.dataset.qty]) {
          m.items[+t.dataset.qty].qty = Math.max(0, +t.value || 0);
          save(); document.dispatchEvent(new CustomEvent('gymapp:render'));
        }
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
  },
  act(name, node, rerender) {
    const id = node.getAttribute('data-id');
    switch (name) {
      case 'day-prev': state.ctx.foodDate = C.addDays(date(), -1); rerender(); break;
      case 'day-next': if (date() < C.today()) { state.ctx.foodDate = C.addDays(date(), 1); rerender(); } break;
      case 'day-today': state.ctx.foodDate = C.today(); rerender(); break;
      case 'eat-box': {
        // An empty dinner left by clearing its last item would block the box.
        const empty = dinner();
        if (empty && !empty.items.length) db.meals = db.meals.filter(x => x !== empty);
        const m = eatBox(id, date());
        if (!m) break;
        rerender();
        toast('Dinner logged', { label: 'Undo', fn: () => { removeMeal(m.id); rerender(); } });
        break;
      }
      case 'del-dinner': {
        const m = dinner();
        if (m) { removeMeal(m.id); rerender(); toast(m.boxId ? 'Box back in the fridge' : 'Dinner cleared'); }
        break;
      }
      case 'portion': {
        const m = dinner(), b = m && m.boxId ? box(m.boxId) : null;
        if (!b) break;
        const p = +node.getAttribute('data-p');
        m.portion = p;
        for (const it of m.items) {
          if (!it.fromBox) continue;
          it.qty = (it.foodId === b.proteinId ? b.proteinG : b.carbG) * p;
        }
        save(); rerender(); break;
      }
      case 'del-item': {
        const m = dinner();
        if (m) {
          m.items.splice(+node.getAttribute('data-j'), 1);
          if (!m.items.length) db.meals = db.meals.filter(x => x !== m);
          save(); rerender();
        }
        break;
      }
      case 'add-item': addItem(rerender); break;
      case 'add-boxes': addBoxesSheet(rerender); break;
      case 'box-out': boxOutSheet(id, rerender); break;
    }
  }
};

// ---- the Saturday shop -----------------------------------------------------

function addBoxesSheet(rerender) {
  const plan = db.mealPlan;
  const menu = sec => db.foods.filter(f => f.group === plan.vendor && f.section === sec);
  const pick = { protein: null, carb: null, count: 1, on: C.today() };

  const chips = sec => '<div class="chips">' + menu(sec).map(f =>
    '<button class="chip pick" data-pick="' + sec + '" data-fid="' + f.id + '">' + esc(f.name) + '</button>').join('') + '</div>';

  const node = sheet('Add boxes',
    '<div class="small muted" style="margin-bottom:8px">Protein \u00b7 ' + num(plan.proteinG) + ' g</div>' + chips('protein') +
    '<div class="small muted" style="margin:16px 0 8px">Carb \u00b7 ' + num(plan.carbG) + ' g</div>' + chips('carb') +
    '<div class="steprow"><div class="stepper"><div class="k">Boxes</div><div class="row">' +
      '<button class="st" data-step="-1" aria-label="One fewer">\u2212</button>' +
      '<span class="v num" id="bx-count">1</span>' +
      '<button class="st" data-step="1" aria-label="One more">+</button></div></div></div>' +
    '<label class="field" style="margin-top:12px"><span>Bought on</span>' +
      '<input type="date" id="bx-on" value="' + pick.on + '"></label>' +
    '<div class="small" id="bx-sum" style="margin-top:14px;min-height:38px"></div>' +
    '<button class="btn primary block" style="margin-top:8px" id="bx-add" disabled>Add</button>' +
    '<button class="btn block ghost" style="margin-top:8px" data-act="sheet-close">Done</button>',
    { onMount(node) {
        const sync = () => {
          node.querySelectorAll('[data-pick]').forEach(c =>
            c.classList.toggle('on', pick[c.getAttribute('data-pick')] === c.getAttribute('data-fid')));
          node.querySelector('#bx-count').textContent = pick.count;
          const ready = pick.protein && pick.carb;
          const add = node.querySelector('#bx-add');
          add.disabled = !ready;
          add.textContent = 'Add ' + pick.count + (pick.count === 1 ? ' box' : ' boxes');
          const sample = { proteinId: pick.protein, carbId: pick.carb, proteinG: plan.proteinG, carbG: plan.carbG };
          node.querySelector('#bx-sum').innerHTML = ready
            ? macroLine(C.boxMacros(sample)) + ' a box<br><span class="muted">' + pick.count + ' \u00d7 ' +
              esc(plan.currency) + ' ' + n(plan.boxPrice, 2) + ' = ' +
              num(n(pick.count * plan.boxPrice, 2)) + ' ' + esc(plan.currency) + '</span>'
            : '<span class="muted">Pick one protein and one carb.</span>';
        };
        node.addEventListener('click', e => {
          const c = e.target.closest('[data-pick]');
          if (c) { pick[c.getAttribute('data-pick')] = c.getAttribute('data-fid'); sync(); return; }
          const s = e.target.closest('[data-step]');
          if (s) { pick.count = Math.max(1, Math.min(14, pick.count + +s.getAttribute('data-step'))); sync(); }
        });
        node.querySelector('#bx-on').addEventListener('change', e => { pick.on = e.target.value || C.today(); });
        node.querySelector('#bx-add').addEventListener('click', () => {
          if (!pick.protein || !pick.carb) return;
          addBoxes(pick.protein, pick.carb, pick.count, pick.on);
          toast(pick.count + (pick.count === 1 ? ' box' : ' boxes') + ' added');
          // Ready for the next combination: most weeks are several.
          pick.protein = null; pick.carb = null; pick.count = 1;
          sync(); rerender();
        });
        sync();
      } });
  return node;
}

function boxOutSheet(id, rerender) {
  const b = box(id);
  if (!b) return;
  sheet(C.boxLabel(b),
    '<p class="muted small" style="margin:0 0 16px">Take one box out of the fridge. ' +
      'Thrown away still counts in what you spent; added by mistake does not.</p>' +
    '<button class="btn block" data-bo="discard">Thrown away</button>' +
    '<button class="btn block ghost danger" style="margin-top:8px" data-bo="delete">Added by mistake</button>' +
    '<button class="btn block ghost" style="margin-top:8px" data-act="sheet-close">Cancel</button>',
    { onMount(node) {
        node.querySelector('[data-bo="discard"]').addEventListener('click', () => {
          b.status = 'discarded'; save(); closeSheet(); rerender();
        });
        node.querySelector('[data-bo="delete"]').addEventListener('click', () => {
          db.boxes = db.boxes.filter(x => x.id !== id); save(); closeSheet(); rerender();
        });
      } });
}

// ---- anything that was not a box -------------------------------------------

function addItem(rerender) {
  const list = () => db.foods.slice().sort((a, b) => a.name < b.name ? -1 : 1);
  const per = f => f.unit === 'piece' ? 1 : 100;
  const render = q => {
    const needle = q.trim().toLowerCase();
    const rows = list().filter(f => !needle || f.name.toLowerCase().includes(needle));
    return rows.length
      ? rows.map(f => '<button class="item" data-fid="' + f.id + '">' +
          '<div class="grow"><div class="t">' + esc(f.name) + '</div>' +
          '<div class="s">' + n(f.kcalPerUnit * per(f), 0) + ' kcal \u00b7 ' +
          n(f.proteinPerUnit * per(f), 1) + ' g protein per ' +
          (f.unit === 'piece' ? 'piece' : '100 ' + f.unit) + '</div></div>' +
          '<span class="chev">' + ICON.plus + '</span></button>').join('')
      : '<div class="empty small">Nothing matches. Add it to your library below.</div>';
  };

  sheet('Add to dinner',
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
            dinner(true).items.push({ foodId: f.id, qty: f.group ? 200 : per(f) });
            save(); closeSheet(); rerender();
          }));
        wire();
        node.querySelector('#fnew').addEventListener('click', () => newFood(true, rerender));
      } });
}

// Create a food, or edit one when `existing` is given. Carbs and fat are
// optional: the staples never had them, the menu always does.
function newFood(toDinner, rerender, existing) {
  const f0 = existing || null;
  // A menu item is edited per 150 g, the basis its menu prints.
  const basis = u => f0 && f0.group && u === 'g' ? 150 : u === 'piece' ? 1 : 100;
  const per0 = basis(f0 ? f0.unit : 'g');
  const val = k => f0 && f0[k] != null ? +(f0[k] * per0).toFixed(1) : '';
  const k = C.macroCheck(f0);
  const warning = f0 && (f0.check || (k && k.flagged
    ? 'Macros add up to ' + n(k.fromMacros, 0) + ' kcal per 150 g; the menu says ' + n(k.label, 0) + '. Check the box label.'
    : null));
  const unitOpt = (v, label) => '<option value="' + v + '"' + (f0 && f0.unit === v ? ' selected' : '') + '>' + label + '</option>';
  sheet(f0 ? 'Edit food' : 'New food',
    (warning ? '<div class="small" style="color:var(--ember);margin-bottom:10px">' + esc(warning) + '</div>' : '') +
    '<label class="field"><span>Name</span><input id="nf-name" placeholder="e.g. grilled kebab" value="' + esc(f0 ? f0.name : '') + '"></label>' +
    '<label class="field" style="margin-top:10px"><span>Measured in</span>' +
      '<select id="nf-unit">' + unitOpt('g', 'grams') + unitOpt('ml', 'millilitres') +
      unitOpt('piece', 'pieces / servings') + '</select></label>' +
    '<div class="grid2" style="margin-top:10px">' +
      '<label class="field"><span>kcal per <i class="nf-u">100 g</i></span><input id="nf-kcal" type="number" inputmode="decimal" value="' + val('kcalPerUnit') + '"></label>' +
      '<label class="field"><span>protein (g) per <i class="nf-u">100 g</i></span><input id="nf-pro" type="number" inputmode="decimal" value="' + val('proteinPerUnit') + '"></label>' +
      '<label class="field"><span>carbs (g) per <i class="nf-u">100 g</i></span><input id="nf-carb" type="number" inputmode="decimal" value="' + val('carbsPerUnit') + '"></label>' +
      '<label class="field"><span>fat (g) per <i class="nf-u">100 g</i></span><input id="nf-fat" type="number" inputmode="decimal" value="' + val('fatPerUnit') + '"></label>' +
    '</div>' +
    '<button class="btn primary block" style="margin-top:16px" id="nf-save">' +
      (f0 ? 'Save' : toDinner ? 'Save and add' : 'Save') + '</button>',
    { onMount(node) {
        const unit = node.querySelector('#nf-unit');
        const sync = () => {
          const label = unit.value === 'piece' ? 'piece' : basis(unit.value) + ' ' + unit.value;
          node.querySelectorAll('.nf-u').forEach(i => { i.textContent = label; });
        };
        unit.addEventListener('change', sync); sync();
        node.querySelector('#nf-save').addEventListener('click', () => {
          const name = node.querySelector('#nf-name').value.trim();
          const read = id => { const v = node.querySelector(id).value; return v === '' ? null : +v; };
          const kcal = read('#nf-kcal');
          if (!name || !kcal) { toast('A name and a calorie figure are needed'); return; }
          const per = basis(unit.value);
          const perUnit = v => v == null ? null : v / per;
          const f = f0 || { id: newId('f', C.today()) };
          Object.assign(f, { name, unit: unit.value, kcalPerUnit: kcal / per,
                             proteinPerUnit: perUnit(read('#nf-pro')) || 0,
                             carbsPerUnit: perUnit(read('#nf-carb')),
                             fatPerUnit: perUnit(read('#nf-fat')) });
          // A corrected row no longer needs the warning it carried.
          if (f0) f.check = null;
          if (!f0) db.foods.push(f);
          if (toDinner && !f0) dinner(true).items.push({ foodId: f.id, qty: per });
          save(); closeSheet(); rerender(); toast(f0 ? 'Saved' : 'Added to your library');
        });
      } });
}

export { newFood };
