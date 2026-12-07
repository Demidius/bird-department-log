// ux4.js — v2: further small touches (continues ux3.js; loads after exports.js, before main.js). New small changes go here.
// 1) Computer / tablet «Now»: the 1–5 score buttons of an observation sit to the right of the text: text 2/3, buttons 1/3,
//    the buttons in 2 rows of 3 (1 2 3 / 4 5 ⋯), from a list column of 500px (pc.js kept them under the text below 680px).
//    The column width comes as the class cw440 on .pc-list (name kept; set from 500px), set after every render and on resize (no container query —
//    see the note in pc.js).
// 2) Time fields (dose / check / feeding times, reminder time): no «clear» cross and no browser arrow inside the field — the
//    time fits in full on a phone; a tap anywhere on the field opens the clock (exports.js).
// 3) «⋯» menu of an observation: «Edit observation» (reason, how often, how long, check times) for the author / admin.
// 4) Record card of a running task (treatment, observation, feeding): the same buttons as its card in «Now» — Give / 1–5 / ⋯ —
//    so it can be done from the card too (the buttons are taken from taskHTML, their handlers are the usual global ones).
// 5) Record card: «Edit record» and «Delete» as clear buttons — card background and a frame (they were lost on the tinted window).

/* 1) score buttons to the right of the text */
const ux4Size = () => { const l = document.querySelector('.pc-list'); if (l) l.classList.toggle('cw440', l.clientWidth >= 500); };
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); ux4Size(); }; });
addEventListener('resize', ux4Size);
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (min-height: 500px){'
  + '.pc-list.cw440 .bl-task:has(.bl-score):has(> .acts){grid-template-columns:auto minmax(0,2fr) minmax(0,1fr) auto;align-items:center}'
  + '.pc-list.cw440 .bl-task:has(.bl-score)>.bl-badge{align-self:start}.pc-list.cw440 .bl-task:has(.bl-score)>.tt{min-width:0}'
  + '.pc-list.cw440 .bl-task:has(.bl-score)>.acts{grid-column:3;grid-row:1;margin:0;align-self:center;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}'
  + '.pc-list.cw440 .bl-task:has(.bl-score)>.when{grid-column:4;grid-row:1;align-self:start;min-width:34px;text-align:right}'
  + '.pc-list.cw440 .bl-task .acts>.bl-score{display:contents}.pc-list.cw440 .bl-task .bl-score button,.pc-list.cw440 .bl-task:has(.bl-score) .acts>.bl-btn.icon{width:auto;min-width:0;height:36px;min-height:36px;padding:0;font-size:14px;border-radius:9px}}</style>');

/* 2) time fields */
document.head.insertAdjacentHTML('beforeend', '<style>.clrw:has(> input[type=time]) > .clrx{display:none!important}.clrw > input[type=time]{padding-right:10px!important}'
  + 'input[type=time]::-webkit-calendar-picker-indicator{display:none}input[type=time]{font-variant-numeric:tabular-nums}'
  + '.tmrow{gap:6px}.tmrow.one .tmi{flex:0 0 auto;width:150px}.tmi{gap:4px}.tmi .clrw{flex:1;min-width:0}.tmi input{width:100%;padding:0 6px!important;text-align:center}</style>');

/* 3) edit an observation from its «⋯» menu */
const _watchMenuE = watchMenu;
watchMenu = function () {
  const h = _watchMenuE(), r = D.rec.find(x => x.id === st.wmenu); if (!r || !canEditRec(r)) return h;
  const i = h.indexOf(`<button data-rec="${r.id}"`); if (i < 0) return h;
  return h.slice(0, i) + `<button data-editwatch="1">${ic('pen', 18)}<span><b>${L('Edytuj obserwację', 'Редактировать наблюдение', 'Edit observation')}</b><small>${L('powód, częstotliwość, godziny oceny', 'причина, частота, время оценки', 'reason, frequency, check times')}</small></span></button>` + h.slice(i);
};
document.addEventListener('click', e => {
  if (!e.target.closest || !e.target.closest('[data-editwatch]')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const r = D.rec.find(x => x.id === st.wmenu); st.wmenu = null; if (r && canEditRec(r)) openEdit(r); render();
}, true);

/* 4) task buttons in the record card */
function ux4Acts(h) {
  const i = h.indexOf('<div class="acts">'); if (i < 0) return '';
  const re = /<\/?div\b/g; re.lastIndex = i; let d = 0, m;
  while ((m = re.exec(h))) { d += m[0] === '<div' ? 1 : -1; if (!d) return h.slice(i, m.index + 6); }
  return '';
}
const _recCardA = recCard;
recCard = function () {
  const h = _recCardA(), id = st.rec; if (!id || !canWrite()) return h;
  const x = taskCards().find(t => (t.rx && t.rx.id === id) || (t.watch && t.watch.id === id) || t.rec === id); if (!x) return h;
  let acts = ux4Acts(taskHTML(x));
  if (!acts && x.doneToday) acts = `<p class="rcwhen" style="margin:0">${ic('check', 15, 2.4)}${L('Na dziś zrobione', 'На сегодня сделано', 'Done for today')}</p>`;
  if (!acts) return h;
  const b = `<div class="rcact g-${x.g}">${x.slot ? `<p class="rcwhen">${ic('clock', 15)}${L('Następne: ', 'Следующее: ', 'Next: ')}<b>${esc(x.when)}</b></p>` : ''}${acts}</div>`;
  const s0 = h.indexOf('<div class="scroll">'), j = [h.indexOf('<div class="bl-row" style="gap:6px;margin-top:10px"><button class="bl-btn" style="flex:1" data-editrec', s0), h.indexOf('<div class="ntcard">', s0), h.indexOf('<div class="sec">', s0)].filter(v => v > s0).sort((a, c) => a - c)[0];
  return j ? h.slice(0, j) + b + h.slice(j) : h;
};
document.head.insertAdjacentHTML('beforeend', '<style>.rcact{margin-top:12px;padding:12px;border-radius:16px;background:var(--card);box-shadow:var(--shadow-card)}.rcact .acts{display:flex;gap:var(--space-2)}.rcact .acts .grow{flex:1}'
  + '.rcwhen{display:flex;align-items:center;gap:6px;margin:0 0 8px;font:600 13px/1.2 var(--font-text);color:var(--muted)}.rcwhen b{color:var(--ink)}</style>');

/* 5) Edit / Delete buttons of the record card */
document.head.insertAdjacentHTML('beforeend', '<style>.cardscr .bl-btn[data-editrec],.cardscr .bl-btn[data-delrec]{background:var(--card);border:1.5px solid var(--ctl-line);box-shadow:var(--shadow-card)}'
  + '.cardscr .bl-btn[data-delrec]{border-color:color-mix(in srgb, var(--health) 55%, var(--line))}</style>');
