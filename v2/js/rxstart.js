// rxstart.js — «Pierwsze podanie» in the «Nowe zlecenie» form (model.js rxStart / rxPlanned): today (default), tomorrow or any later date.
// A later date is saved as f.from = 'YYYY-MM-DD'; until that day the prescription is «planned»: not in «Now», not counted as treated,
// shown in the animal card under «Zaplanowane» and in the calendar on its first day (and its last day, when the number of days is set).
// Reminders («Przypominaj») start on that day. With «jednorazowo» the field is «Dzień podania» and «Ile dni» is hidden (and not saved). Today or an earlier date — no f.from (starts now, as before).
const rxOnce = f => f && f.fv && f.fv.freq === 4; // «jednorazowo»: no «Ile dni»
const rxDay = n => ymd(today0() + n * DAY + DAY / 2);
function rxField() {
  const f = F(), v = f.fv.from && f.fv.from > rxDay(0) ? f.fv.from : '';
  return fld(rxOnce(f) ? L('Dzień podania', 'День подачи', 'Dose day') : L('Pierwsze podanie', 'Первая подача', 'First dose'), `<div class="bl-chips rxfrom"><button type="button" class="bl-chip phrase" data-rxfrom="0" aria-pressed="${!v}">${L('Dziś', 'Сегодня', 'Today')}</button><button type="button" class="bl-chip phrase" data-rxfrom="1" aria-pressed="${v === rxDay(1)}">${L('Jutro', 'Завтра', 'Tomorrow')}</button>`
    + `<input type="date" class="inp rxdate${v && v !== rxDay(1) ? ' on' : ''}" data-rxdate="1" min="${rxDay(1)}" value="${esc(v)}" aria-label="${L('Inna data', 'Другая дата', 'Another date')}"></div>`
    + (v ? `<p class="tip">${L('Zlecenie pojawi się w „Teraz” ', 'Назначение появится в «Сейчас» ', 'The prescription will appear in «Now» ')}${esc(fDay(rxStart({f: {from: v}})))}</p>` : ''));
}
const _medFormRx = medForm;
medForm = function () {
  const h = _medFormRx.apply(this, arguments), f = F(); if (!f || f.kind !== 'tstart') return h;
  const i = h.indexOf(`<span>${L('Ile dni', 'Сколько дней', 'How many days')}</span>`), j = i > 0 ? h.lastIndexOf('<div class="bl-field', i) : -1;
  if (j < 0) return h;
  const k = h.indexOf('<div class="bl-field', i); // the field after «Ile dni» (Powód)
  return h.slice(0, j) + rxField() + (rxOnce(f) && k > 0 ? h.slice(k) : h.slice(j));
};
const _buildFRx = buildF;
buildF = function (base) {
  const o = _buildFRx.apply(this, arguments), f = F();
  if (f && f.kind === 'tstart' && !base) { if (!(typeof o.from === 'string' && /^\d{4}-\d\d-\d\d$/.test(o.from) && o.from > rxDay(0))) delete o.from; if (o.freq === 4) delete o.days; }
  return o;
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-rxfrom]'), f = F(); if (!b || !f) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (b.dataset.rxfrom === '0') delete f.fv.from; else f.fv.from = rxDay(+b.dataset.rxfrom);
  render();
}, true);
document.addEventListener('change', e => {
  const t = e.target, f = F(); if (!f || !t.dataset || !t.dataset.rxdate) return;
  if (t.value && t.value > rxDay(0)) f.fv.from = t.value; else delete f.fv.from;
  setTimeout(render, 0);
});
// animal card: «Zaplanowane» after «Trwa teraz»
const rxPlanHTML = x => `<button class="bl-task g-health rxplan" data-rec="${esc(x.r.id)}">${badge('health', kIcon('tstart'))}<div class="tt"><span class="what">${esc([x.r.f.drug, x.r.f.dose, medRouteLabel(x.r.f.route)].filter(Boolean).join(' ') + (x.r.f.freq != null ? ' · ' + pick('freq', x.r.f.freq) : ''))}</span>`
  + `<span class="meta">${L('pierwsze podanie ', 'первая подача ', 'first dose ')}${esc(fDay(x.start))}${x.r.f.days ? ' · ' + esc(OPT.days()[DAYS_N.indexOf(+x.r.f.days)] || x.r.f.days + ' ' + L('dni', 'дн.', 'days')) : ''}</span></div><span class="when">${esc(fDate(x.start))}</span></button>`;
const _animalCardRx = animalCard;
animalCard = function () {
  const h = _animalCardRx.apply(this, arguments), a = anById(st.ani); if (!a) return h;
  const pl = rxPlanned().filter(x => x.r.department === (a.department || 'ptaszarnia') && key(x.r.bird) === key(a.name)); if (!pl.length) return h;
  const block = `<div class="sec"><span>${L('Zaplanowane', 'Запланировано', 'Planned')}</span><span>${pl.length}</span></div><div class="stack">${pl.map(rxPlanHTML).join('')}</div>`;
  const s = h.indexOf('<div class="scroll">'), i0 = h.indexOf('data-add="an"', s), i = h.indexOf('<div class="sec', i0 > 0 ? i0 : s);
  const ongoing = h.indexOf(`<span>${L('Trwa teraz', 'Идёт сейчас', 'Ongoing')}</span>`, s);
  const at = ongoing > 0 ? h.indexOf('<div class="sec', h.indexOf('<div class="stack">', ongoing)) : i;
  return at > 0 ? h.slice(0, at) + block + h.slice(at) : h;
};
document.head.insertAdjacentHTML('beforeend', `<style>
.rxfrom{align-items:center}.rxfrom .rxdate{width:auto;flex:1 1 150px;min-height:40px;border-radius:999px;padding:0 14px;font-size:14px}
.rxfrom .rxdate.on{border-color:var(--g,var(--accent));box-shadow:inset 0 0 0 1px var(--g,var(--accent))}
.rxplan{width:100%;border:0;text-align:left;color:var(--ink);cursor:pointer;font:inherit;opacity:.85}
.rxplan>.tt{grid-column:2!important;grid-row:1}.rxplan>.when{grid-column:3!important;grid-row:1;color:var(--muted)!important}
</style>`);
