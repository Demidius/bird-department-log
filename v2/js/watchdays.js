// watchdays.js — observation on chosen days (owner, 20.12.2026): «Jak często» gets «Wybrane dni tygodnia» (freq 6, f.wd = [0..6], Monday = 0)
// and «Wybrane dni miesiąca» (freq 7, f.md = [1..31]; a day past the month's end counts on its last day). Under the chips: the days to tick.
// In the watch form the days are fv.wd / fv.md; under «Postaw pod obserwację» in «Uraz / objaw» — fv.wwd / fv.wmd (saved as wd / md).
// Due only on those days, once (model.js activeWatches, schedule.js, the notify Edge Function observation()).
OPT.freq_w = (base => () => base().concat(LA(['Wybrane dni tygodnia', 'Wybrane dni miesiąca'], ['Выбранные дни недели', 'Выбранные дни месяца'], ['Chosen weekdays', 'Chosen days of the month'])))(OPT.freq_w);
const WD7 = () => LA(['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'], ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
function wdaysField(freq, wkey, mkey) {
  const fv = F().fv, sel = new Set(fv[freq === 6 ? wkey : mkey] || []), attr = freq === 6 ? 'data-wwd' : 'data-wmd', k = freq === 6 ? wkey : mkey;
  const items = freq === 6 ? WD7().map((t, i) => [i, t]) : Array.from({length: 31}, (_, i) => [i + 1, String(i + 1)]);
  return fld(freq === 6 ? L('Które dni tygodnia', 'Какие дни недели', 'Which weekdays') : L('Które dni miesiąca', 'Какие дни месяца', 'Which days of the month'),
    `<div class="bl-chips wdays${freq === 7 ? ' md' : ''}">${items.map(([v, t]) => `<button type="button" class="bl-chip phrase" ${attr}="${v}" data-wk="${k}" aria-pressed="${sel.has(v)}">${t}</button>`).join('')}</div>`
    + (freq === 7 ? `<p class="tip">${L('29–31: w krótszym miesiącu — ostatniego dnia', '29–31: в коротком месяце — в последний день', '29–31: in a shorter month — on its last day')}</p>` : ''));
}
// the watch form: after «Jak często»
const _genericFormWd = genericForm;
genericForm = function () {
  const h = _genericFormWd.apply(this, arguments), f = F(); if (!f || f.kind !== 'watch' || ![6, 7].includes(f.fv.freq)) return h;
  const i = h.indexOf('data-fv="freq"'), j = i < 0 ? -1 : h.indexOf('<div class="bl-field', i); if (j < 0) return h;
  return h.slice(0, j) + wdaysField(f.fv.freq, 'wd', 'md') + h.slice(j);
};
// «Postaw pod obserwację» in «Uraz / objaw»
const _fieldHTMLWd = fieldHTML;
fieldHTML = function (x) {
  const h = _fieldHTMLWd.apply(this, arguments), f = F();
  if (!x || x[0] !== 'watchopts' || !f || !f.fv.watch || ![6, 7].includes(f.fv.wfreq)) return h;
  return h.replace(/<\/div>$/, wdaysField(f.fv.wfreq, 'wwd', 'wmd') + '</div>');
};
const _saveFormWd = saveForm;
saveForm = function () {
  const f = F();
  if (f) {
    const q = f.kind === 'watch' ? [f.fv.freq, 'wd', 'md'] : f.kind === 'injury' && f.fv.watch ? [f.fv.wfreq, 'wwd', 'wmd'] : null;
    if (q && q[0] === 6 && !(f.fv[q[1]] || []).length) { f.err = L('Wybierz dni tygodnia', 'Выбери дни недели', 'Choose the weekdays'); return render(); }
    if (q && q[0] === 7 && !(f.fv[q[2]] || []).length) { f.err = L('Wybierz dni miesiąca', 'Выбери дни месяца', 'Choose the days of the month'); return render(); }
    if (f.kind === 'watch') { if (f.fv.freq !== 6) delete f.fv.wd; if (f.fv.freq !== 7) delete f.fv.md; }
  }
  return _saveFormWd.apply(this, arguments);
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-wwd],[data-wmd]'), f = F(); if (!b || !f) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const k = b.dataset.wk, v = +(b.dataset.wwd ?? b.dataset.wmd), s = new Set(f.fv[k] || []);
  s.has(v) ? s.delete(v) : s.add(v); f.fv[k] = [...s].sort((a, c) => a - c); render();
}, true);
document.head.insertAdjacentHTML('beforeend', '<style>.wdays.md{display:grid;grid-template-columns:repeat(7,1fr);gap:6px}.wdays.md .bl-chip{justify-content:center;padding:0;min-width:0}</style>');
