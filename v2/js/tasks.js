// tasks.js — «Zadanie» (owner's design, 18.12.2026): one entry for everything that is to be done later.
// • «Co zapisać?»: a wide «Zadanie» tile above the categories (the plan form, plans.js planForm).
// • The form asks «Co?» → «Jak często?»: Raz (a day, with Dziś / Jutro / Za tydzień) · W okresie (from–to) · Regularnie
//   (days of the week / day of the month / every N weeks or months); «Wypróżnienie» keeps its interval («Pilnuj odstępu»).
//   «Albo: Nowe zlecenie · Pod obserwacją» open those forms. Stored as before — record 'plan' (f.pk, f.pm …).
// • «Próbka do badania»: an «other» task (f.pk 2) whose name is built from the material and the lab, plus f.sample {mat, lab};
//   in its record card «Dodaj wynik» opens a «Zabieg» record for its animals with «Wynik badania: …» (text, photo, document).
BirdLog.icons.flask = BirdLog.icons.flask || '<path d="M9 3h6"/><path d="M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2h12.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7 15h10"/>';
OPT.smat = () => LA(['Kał', 'Krew', 'Wymaz', 'Pióra', 'Mocz'], ['Кал', 'Кровь', 'Мазок', 'Перья', 'Моча'], ['Faeces', 'Blood', 'Swab', 'Feathers', 'Urine']);

// the tile above the categories (kindmenu.js has drawn the menu by now)
const _stepWhatTk = stepWhat;
stepWhat = function () {
  const h = _stepWhatTk(), i = h.indexOf('<div class="kwmain">'); if (i < 0 || !/data-kind="plan"/.test(h)) return h;
  const tile = `<button type="button" class="kwtask" data-kind="plan"><span class="bl-badge">${ic('repeat', 22)}</span><span><b>${L('Zadanie', 'Задача', 'Task')}</b><small>${L('jednorazowe lub powtarzane · próbka do badania', 'разовая или повторяющаяся · проба на анализ', 'one-time or repeated · lab sample')}</small></span>${ic('chev', 18)}</button>`;
  return h.slice(0, i + 20) + tile + h.slice(i + 20);
};

window.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-tksample],[data-tkof],[data-tkday],[data-tkres],.bl-sheet [data-fv="pk"]'), f = F();
  if (!b) return;
  const d = b.dataset;
  if (d.tkres) { e.preventDefault(); e.stopImmediatePropagation(); return tkResult(d.tkres); }
  if (!f || f.kind !== 'plan') return;
  if (d.fv === 'pk') { delete f.fv.sample; return; } // a plain kind: the default handler sets it
  e.preventDefault(); e.stopImmediatePropagation();
  if (d.tksample) { f.fv.pk = 2; f.fv.sample = f.fv.sample || {mat: [], lab: ''}; if (f.fv.smat == null) f.fv.smat = [0]; }
  if (d.tkof) { const v = f.fv; v.pm = d.tkof === 'once' ? 0 : d.tkof === 'period' ? 1 : (v.pm >= 2 && v.pm <= 4 ? v.pm : 2); if (v.pm === 0 && !v.d) v.d = ymd(today0() + 12 * 3600e3); }
  if (d.tkday != null) f.fv.d = ymd(today0() + (+d.tkday) * DAY + 12 * 3600e3);
  f.err = ''; render();
}, true);

// «Dodaj wynik»: a «Zabieg» record of the sample's animals, «Wynik badania: <material>»
function tkResult(id) {
  const r = D.rec.find(x => x.id === id); if (!r || !r.f.sample) return;
  const an = (r.f.ani || []).map(anByName).filter(Boolean), mat = pick('smat', r.f.sample.mat);
  const kind = [L('Wynik badania', 'Результат анализа', 'Lab result') + (mat ? ': ' + mat.toLowerCase() : '')];
  if (an.length > 1) { st.multi = new Set(an.map(a => a.id)); newAdd({step: 'form', kind: 'proc', target: 'multi', from: 'direct'}); }
  else newAdd({step: 'form', kind: 'proc', target: an.length ? 'animal' : 'place', ani: an[0] ? an[0].id : null, plc: r.f.place ? (plByName(r.f.place) || {}).id : null, from: 'direct'});
  st.add.fv = {kind, res: null}; st.add.note = r.f.sample.lab ? L('Laboratorium: ', 'Лаборатория: ', 'Lab: ') + r.f.sample.lab + '\n' : '';
  render();
}
const _recCardTk = recCard;
recCard = function () {
  const h = _recCardTk(), r = D.rec.find(x => x.id === st.rec); if (!r || r.k !== 'plan' || !r.f.sample) return h;
  const res = D.rec.filter(x => x.k === 'proc' && x.at >= r.at && Array.isArray(x.f.kind) && x.f.kind.some(k => typeof k === 'string' && /^(Wynik badania|Результат анализа|Lab result)/.test(k)) && (r.f.ani || []).some(n => key(n) === key(x.bird)));
  const box = `<div class="tkres"><div class="sec"><span>${L('Wynik', 'Результат', 'Result')}</span><span>${res.length || ''}</span></div>${res.map(x => `<button class="plrow plgo" data-rec="${x.id}"><span>${esc(x.note || recTitle(x))}</span><small>${relDay(x.at)}</small></button>`).join('')}<button type="button" class="bl-btn wide" data-tkres="${esc(r.id)}">${ic('plus', 18, 2.6)}${L('Dodaj wynik', 'Добавить результат', 'Add result')}</button></div>`;
  const i = h.indexOf('<div class="ntcard'); return i >= 0 ? h.slice(0, i) + box + h.slice(i) : h.replace('<div class="sec">', box + '<div class="sec">');
};
