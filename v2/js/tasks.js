// tasks.js — «Zaplanuj» (owner's design, 18.12.2026): the first button of every category in «Co zapisać?» plans that category's
// action for later. The form (plans.js planForm): «Co?» (the category's actions, tkKinds) → «Jak często?» (Raz with Dziś / Jutro /
// Za tydzień · W okresie · Regularnie) → «Kto wykona» → description and the reminder row. Stored as before — record 'plan':
//   built-in kinds keep their f.pk (0 bath, 1 weighing, 3 feeding, 4 stool interval, 2 «Inne» with f.pname);
//   a record kind of the category is f.pk 2 + f.act (its kind) with f.pname = its name; «Próbka do badania» is f.pk 2 + f.sample {mat, lab}.
// On the day it shows in «Teraz» (animal, date, who): «Zrobione» — for f.act it opens that kind's form for the animal, the saved record
// carries f.plan / f.occ and closes the task; «Jutro», «Przenieś», «Pomiń» (plans.js). Loads before kindmenu.js.
BirdLog.icons.flask = BirdLog.icons.flask || '<path d="M9 3h6"/><path d="M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>';
OPT.smat = () => LA(['Kał', 'Krew', 'Wymaz', 'Pióra', 'Mocz'], ['Кал', 'Кровь', 'Мазок', 'Перья', 'Моча'], ['Faeces', 'Blood', 'Swab', 'Feathers', 'Urine']);
// what can be planned in each category: {pk} built-in, {act} a record kind, {sample}
const TK_ACTS = {
  health: [{pk: 1}, {act: 'tdose'}, {act: 'proc'}, {pk: 0}, {sample: 1}, {pk: 4}, {pk: 2}],
  obs: [{act: 'obs'}, {act: 'score'}, {pk: 2}],
  breed: [{act: 'mate'}, {act: 'lay'}, {act: 'incub'}, {act: 'hatch'}, {act: 'fledge'}, {act: 'birth'}, {pk: 2}],
  keep: [{pk: 3}, {act: 'expo'}, {act: 'diet'}, {act: 'env'}, {act: 'enr'}, {pk: 2}],
};
const tkGroup = v => v.plg || (v.sample || [0, 1, 4].includes(v.pk) ? 'health' : v.pk === 3 ? 'keep' : v.act && KINDS[v.act] ? KINDS[v.act][0] : 'health');
function tkKinds(v) {
  const g = tkGroup(v), m = tgtMammal(), b = tgtBird();
  const list = (TK_ACTS[g] || TK_ACTS.health).filter(x => !(x.act && ((m && ['lay', 'incub', 'hatch', 'fledge'].includes(x.act)) || (b && x.act === 'birth'))));
  const chip = x => x.sample ? `<button class="bl-chip phrase" data-tksample="1" aria-pressed="${!!v.sample}">${ic('flask', 15)}${L('Próbka do badania', 'Проба на анализ', 'Lab sample')}</button>`
    : x.act ? `<button class="bl-chip phrase" data-tkact="${x.act}" aria-pressed="${v.act === x.act}">${ic(kIcon(x.act), 15)}${esc(kName(x.act))}</button>`
    : `<button class="bl-chip phrase" data-fv="pk" data-i="${x.pk}" data-m="" aria-pressed="${v.pk === x.pk && !v.sample && !v.act}">${esc(x.pk === 2 ? L('Inne', 'Другое', 'Other') : x.pk === 4 ? L('Kontrola wypróżnień', 'Контроль дефекации', 'Stool check') : OPT.plk()[x.pk])}</button>`;
  return `<div class="bl-chips">${list.map(chip).join('')}</div>`;
}

// «Zaplanuj» — the first button of each category
const _stepWhatTk = stepWhat;
stepWhat = function () {
  const h = _stepWhatTk(), f = F(); if (!f || f.edit || !tgt().length) return h;
  return h.replace(/<div class="g-(\w+)">(<div class="bl-grouphead">[\s\S]*?<\/div>)<div class="tgrid">/g, (m, g, head) => TK_ACTS[g]
    ? `<div class="g-${g}">${head}<div class="tgrid"><button class="tbtn tkplan" data-plg="${g}"><span class="bl-badge sm">${ic('cal', 18)}</span><span>${L('Zaplanuj', 'Запланировать', 'Plan')}</span></button>` : m);
};

window.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-plg],[data-tksample],[data-tkact],[data-tkof],[data-tkday],[data-tkres],[data-pldo],.bl-sheet [data-fv="pk"]'); if (!b) return;
  const d = b.dataset, f = F();
  if (d.tkres) { e.preventDefault(); e.stopImmediatePropagation(); return tkResult(d.tkres); }
  if (d.pldo) { // «Zrobione» of a planned record kind: its form, for this animal
    const [pid, occ, aid] = d.pldo.split('|'), p = D.rec.find(r => r.id === pid);
    if (!p || !p.f.act || !KINDS[p.f.act]) return;
    e.preventDefault(); e.stopImmediatePropagation();
    newAdd({step: 'form', kind: p.f.act, target: 'animal', ani: aid, from: 'direct'});
    st.add.fv = {plan: pid, occ, batch: pid + '|' + occ}; st.add.note = p.note || '';
    return render();
  }
  if (d.plg && f) { e.preventDefault(); e.stopImmediatePropagation(); Object.assign(f, {kind: 'plan', step: 'form', err: '', fv: {plg: d.plg, pm: 0, d: ymd(today0() + 12 * 3600e3), by: [me]}, pa: {}}); return render(); }
  if (!f || f.kind !== 'plan') return;
  if (d.fv === 'pk') { delete f.fv.sample; delete f.fv.act; return; } // the default handler sets the kind
  e.preventDefault(); e.stopImmediatePropagation();
  if (d.tksample) { f.fv.pk = 2; delete f.fv.act; f.fv.sample = f.fv.sample || {mat: [], lab: ''}; if (f.fv.smat == null) f.fv.smat = [0]; }
  if (d.tkact) { f.fv.pk = 2; f.fv.act = d.tkact; delete f.fv.sample; }
  if (d.tkof) { const v = f.fv; v.pm = d.tkof === 'once' ? 0 : d.tkof === 'period' ? 1 : (v.pm >= 2 && v.pm <= 4 ? v.pm : 2); if (v.pm === 0 && !v.d) v.d = ymd(today0() + 12 * 3600e3); }
  if (d.tkday != null) f.fv.d = ymd(today0() + (+d.tkday) * DAY + 12 * 3600e3);
  f.err = ''; render();
}, true);

// «Dodaj wynik» of a sample: a «Zabieg» record of its animals, «Wynik badania: <material>»
function tkResult(id) {
  const r = D.rec.find(x => x.id === id); if (!r || !r.f.sample) return;
  const an = (r.f.ani || []).map(anByName).filter(Boolean), mat = pick('smat', r.f.sample.mat);
  const kind = [L('Wynik badania', 'Результат анализа', 'Lab result') + (mat ? ': ' + mat.toLowerCase() : '')];
  if (an.length > 1) { st.multi = new Set(an.map(a => a.id)); newAdd({step: 'form', kind: 'proc', target: 'multi', from: 'direct'}); }
  else newAdd({step: 'form', kind: 'proc', target: an.length ? 'animal' : 'place', ani: an[0] ? an[0].id : null, plc: r.f.place ? (plByName(r.f.place) || {}).id : null, from: 'direct'});
  st.add.fv = {kind}; st.add.note = r.f.sample.lab ? L('Laboratorium: ', 'Лаборатория: ', 'Lab: ') + r.f.sample.lab + '\n' : '';
  render();
}
const _recCardTk = recCard;
recCard = function () {
  const h = _recCardTk(), r = D.rec.find(x => x.id === st.rec); if (!r || r.k !== 'plan' || !r.f.sample) return h;
  const res = D.rec.filter(x => x.k === 'proc' && x.at >= r.at && Array.isArray(x.f.kind) && x.f.kind.some(k => typeof k === 'string' && /^(Wynik badania|Результат анализа|Lab result)/.test(k)) && (r.f.ani || []).some(n => key(n) === key(x.bird)));
  const box = `<div class="tkres"><div class="sec"><span>${L('Wynik', 'Результат', 'Result')}</span><span>${res.length || ''}</span></div>${res.map(x => `<button class="plrow plgo" data-rec="${x.id}"><span>${esc(x.note || recTitle(x))}</span><small>${relDay(x.at)}</small></button>`).join('')}<button type="button" class="bl-btn wide" data-tkres="${esc(r.id)}">${ic('plus', 18, 2.6)}${L('Dodaj wynik', 'Добавить результат', 'Add result')}</button></div>`;
  const i = h.indexOf('<div class="ntcard'); return i >= 0 ? h.slice(0, i) + box + h.slice(i) : h.replace('<div class="sec">', box + '<div class="sec">');
};
