// addnew.js — v2: «+» menu → «Dodaj nowe» (add new) → a second list: new animal (arrival), new enclosure / place, new species, new drug
// (loads after planfeed.js, before main.js). Each opens the same form as the «New …» button on its own screen. Only for those who can write.
const AN_NEW = () => [['animal', 'bird', L('Nowe zwierzę', 'Новое животное', 'New animal'), L('przybycie: inny ZOO, ratunek, konfiskata…', 'поступление: из другого зоопарка, спасение, конфискат…', 'arrival: another zoo, rescue, confiscation…')],
  ['place', 'home', L('Nowa woliera / miejsce', 'Новый вольер / место', 'New enclosure / place'), L('budynek, woliera, klatka, inkubator…', 'здание, вольер, клетка, инкубатор…', 'building, aviary, cage, incubator…')],
  ['species', 'book', L('Nowy gatunek', 'Новый вид', 'New species'), L('karta gatunku', 'карточка вида', 'species card')],
  ['drug', 'pill', L('Nowy lek', 'Новое лекарство', 'New drug'), L('dawkowanie, podanie, zdjęcia', 'дозировки, способ подачи, фото', 'dosage, route, photos')]];
const _stepMenuNew = stepMenu;
stepMenu = function () {
  const h = _stepMenuNew(); if (!canWrite()) return h;
  const i = h.indexOf('<div class="dial">'); if (i < 0) return h;
  const b = `<button class="dialbtn dialnew" data-addnew="open"><span class="dic">${ic('plus', 22, 2.4)}</span><span><b>${L('Dodaj nowe', 'Добавить новое', 'Add new')}</b><small>${L('zwierzę, woliera, gatunek, lek', 'животное, вольер, вид, лекарство', 'animal, enclosure, species, drug')}</small></span><em>${ic('chev', 18, 2.4)}</em></button>`;
  return h.slice(0, i + 18) + b + h.slice(i + 18);
};
const _addSheetNew = addSheet;
addSheet = function () {
  const f = st.add; if (!f || f.step !== 'new') return _addSheetNew();
  return `<div class="scrim" data-close="add"></div><div class="dial"><button class="dialbtn dialback" data-addnew="back"><span class="dic">${ic('back', 20)}</span><span><b>${L('Wstecz', 'Назад', 'Back')}</b></span></button>${AN_NEW().map(([k, i, a, b]) => `<button class="dialbtn" data-addnew="${k}"><span class="dic">${ic(i, 22)}</span><span><b>${a}</b><small>${b}</small></span></button>`).join('')}</div><button class="bl-fab dialx" data-close="add" aria-label="×">${ic('x', 24, 2.6)}</button>`;
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-addnew]'); if (!b || !st.add) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const k = b.dataset.addnew;
  if (k === 'open') { st.add.step = 'new'; return render(); }
  if (k === 'back') { st.add.step = 'menu'; return render(); }
  if (!canWrite()) return;
  st.add = null;
  if (k === 'animal') newAdd({step: 'form', kind: 'arrive', target: 'none', fv: {cnt: 0}});
  else if (k === 'place') openEd('pl', true);
  else if (k === 'species') openEd('sp', true);
  else if (k === 'drug') { if (st.scr !== 'drugs' && st.scr !== 'dcard') go({scr: 'drugs'}); st.dform = {routes: [], name: ''}; }
  render();
}, true);
// the phone «back» button inside the second list goes to the first one
addEventListener('popstate', e => { if (!st.add || st.add.step !== 'new') return; e.stopImmediatePropagation(); st.add.step = 'menu'; history.pushState({v2: 1, nav: navOf()}, ''); render(); }, true);
document.head.insertAdjacentHTML('beforeend', '<style>.dialnew>em{margin-left:auto;display:flex;color:var(--muted)}.dialback{min-height:44px}.dialback .dic{background:none}</style>');
// A new species form starts with empty name / Latin / note fields (forms.js openEd set only info) — without them saveEd's .trim()
// failed and «Nie udało się zapisać» showed whenever one of the names was left empty.
const _openEdNew = openEd;
openEd = function (k, isNew) {
  const r = _openEdNew.apply(this, arguments), v = st.ed && st.ed.v;
  if (k === 'sp' && v) for (const f of ['name_pl', 'name_ru', 'name_en', 'latin', 'note']) if (v[f] == null) v[f] = '';
  return r;
};
