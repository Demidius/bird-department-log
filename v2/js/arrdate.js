// arrdate.js — arrival form: the two dates are named plainly («Data urodzenia» under the age, «Data przybycia» at the bottom).
// «Urodzony w ZOO» + a birth date → the arrival date is filled from the birth date (date only), until the user changes it himself.
// «Wpis w dzienniku» (on by default) at the bottom: the arrival goes to the journal and the reports; off = the old «Bez daty» (atMode 'none').
const ARR_BORN = 0; // OPT.from index of «Urodzony w ZOO» (ux3.js)
const arrBd = v => { const n = (v.cnt ?? 0) === 4 ? 0 : v.cnt ?? 0; for (let i = 0; i <= n; i++) if ((v['am' + i] || 'x') === 'd' && v['bd' + i]) return v['bd' + i]; return ''; };
const arrForm = () => { const f = F(); return f && f.kind === 'arrive' && !f.edit ? f : null; };

const _arrAgeD = arrAge;
arrAge = function (i) {
  return _arrAgeD(i).replace(/(<input class="inp" type="date" data-in="fv\.bd\d+"[^>]*>)/, `<label class="adlab"><span>${L('Data urodzenia', 'Дата рождения', 'Birth date')}</span>$1</label>`);
};

const _whenPhotoAd = whenPhoto;
whenPhoto = function (noPhoto) {
  const f = arrForm(); if (!f) return _whenPhotoAd(noPhoto);
  const bd = f.fv.from === ARR_BORN ? arrBd(f.fv) : '';
  if (!f.atTouched) {
    if (bd) { f.atMode = 'd'; f.atd = bd; f.atAuto = 1; }
    else if (f.atAuto) { f.atMode = 'dt'; f.atd = undefined; f.atAuto = 0; }
  }
  const auto = f.atAuto && !f.atTouched, jr = f.atMode !== 'none';
  const tgl = `<button class="tgl2 arrjr ${jr ? 'on' : ''}" data-arrjr="1"><span class="box">${jr ? ic('check', 14, 3) : ''}</span><span><b>${L('Wpis w dzienniku', 'Запись в журнал', 'Journal entry')}</b><small>${jr ? L('przybycie będzie w dzienniku i raportach', 'поступление попадёт в журнал и отчёты', 'the arrival goes to the journal and reports') : L('bez wpisu w dzienniku i raportach', 'без записи в журнал и отчёты', 'no journal or report entry')}</small></span></button>`;
  return _whenPhotoAd(noPhoto).replace(/<button data-atmode="none"[^>]*>[\s\S]*?<\/button>/, '').replace(`<span>${L('Kiedy', 'Когда', 'When')}</span>`,
    `<span>${L('Data przybycia', 'Дата поступления', 'Arrival date')}</span><small class="adhint">${auto ? L('= data urodzenia (urodzony w ZOO)', '= дата рождения (родился в зоопарке)', '= birth date (born in the zoo)') : L('kiedy trafił do działu — wpis w dzienniku', 'когда попал в отдел — запись в журнале', 'when it came to the department — journal entry')}</small>`) + tgl;
};
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-arrjr]'); const f = arrForm(); if (!b || !f) return; e.preventDefault(); e.stopImmediatePropagation();
  f.atTouched = 1; if (f.atMode === 'none') f.atMode = f.atPrev || 'dt'; else { f.atPrev = f.atMode || 'dt'; f.atMode = 'none'; } render(); }, true);
// the user picked the mode or the date himself → no more auto-fill
window.addEventListener('click', e => { if (arrForm() && e.target.closest('[data-atmode],[data-showat]')) arrForm().atTouched = 1; }, true);
window.addEventListener('input', e => { if (arrForm() && e.target.matches('[data-in=atd],[data-in=at]')) arrForm().atTouched = 1; }, true);
// a birth date typed in → refresh the arrival date below
window.addEventListener('change', e => { if (arrForm() && e.target.matches('[data-in^="fv.bd"]') && arrForm().fv.from === ARR_BORN) later(render); });
document.head.insertAdjacentHTML('beforeend', `<style>.adlab{display:flex;flex-direction:column;gap:3px}.adlab>span{font-size:12px;color:var(--mut,#777)}.arrjr{margin-top:10px}.adhint{display:block;font-weight:400;font-size:12px;color:var(--mut,#777);text-transform:none;letter-spacing:0;margin:-2px 0 6px}</style>`);
