// select.js — v2: long lists where only one item can be chosen become a drop-down (loads after expect.js).
// Works on the rendered screen: a row of chips with ≥ 10 single-choice options of one field (edit: data-eset; forms:
// data-fv + data-s, not multi-choice) is shown as one field «chosen value ▾». Tap → the list opens with a search box
// (by words, without diacritics, every word must match); choosing an item closes it. The place picker of the move form
// (.plpick) gets the same search box. Nothing changes in how values are saved — the original chips are clicked.

const DD_MIN = 10;
let DD = {open: '', q: ''};
const ddNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
const ddSig = box => { const b = [...box.children].filter(x => x.tagName === 'BUTTON'); if (b.length < DD_MIN || b.length !== box.children.length) return '';
  if (b.every(x => x.dataset.eset && x.dataset.eset === b[0].dataset.eset)) return 'e:' + b[0].dataset.eset;
  if (b.every(x => x.dataset.fv && x.dataset.fv === b[0].dataset.fv && x.dataset.s != null && x.dataset.pid == null && x.dataset.m == null)) return 'f:' + b[0].dataset.fv;
  return ''; };
const ddFilter = (list, q) => { const w = ddNorm(q).split(/\s+/).filter(Boolean); let n = 0;
  for (const b of list.querySelectorAll(':scope > button')) { const ok = !w.length || w.every(x => ddNorm(b.textContent).includes(x)); b.hidden = !ok; if (ok) n++; }
  const e = list.parentNode.querySelector('.dd-none'); if (e) e.hidden = n > 0; };
const ddSearch = () => `<label class="bl-search dd-q">${ic('search', 18)}<input type="search" data-ddq="1" placeholder="${L('Szukaj…', 'Поиск…', 'Search…')}" autocomplete="off"></label>`;
function ddApply() {
  const root = document.getElementById('app'); if (!root) return;
  root.querySelectorAll('.bl-chips:not(.dd-list)').forEach(box => {
    const sig = ddSig(box); if (!sig || box.closest('.dd')) return;
    const on = box.querySelector('[aria-pressed="true"]'), dis = [...box.children].every(b => b.disabled), open = DD.open === sig;
    const wrap = document.createElement('div'); wrap.className = 'dd' + (open ? ' open' : ''); wrap.dataset.dd = sig;
    wrap.innerHTML = `<button type="button" class="dd-btn" data-ddt="1" ${dis ? 'disabled' : ''} aria-expanded="${open}"><span class="${on ? '' : 'ph'}">${on ? esc(on.textContent.trim()) : L('Wybierz…', 'Выбрать…', 'Choose…')}</span>${ic('chev', 18, 2.4)}</button>`
      + (open ? `<div class="dd-panel">${ddSearch()}<p class="dd-none" hidden>${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p></div>` : '');
    box.parentNode.insertBefore(wrap, box);
    if (open) { box.classList.add('dd-list'); wrap.querySelector('.dd-panel').appendChild(box); const i = wrap.querySelector('[data-ddq]'); i.value = DD.q; ddFilter(box, DD.q);
      if (DD.focus) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } const s = box.querySelector('[aria-pressed="true"]'); if (s && !DD.q) s.scrollIntoView({block: 'nearest'}); }
    else box.hidden = true;
  });
  root.querySelectorAll('.plpick').forEach(pk => { if (pk.querySelectorAll(':scope > button').length < DD_MIN || pk.previousElementSibling && pk.previousElementSibling.classList.contains('dd-q')) return;
    pk.insertAdjacentHTML('beforebegin', ddSearch().replace('data-ddq="1"', 'data-ddq="pl"')); pk.insertAdjacentHTML('afterend', `<p class="dd-none" hidden>${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p>`);
    const i = pk.previousElementSibling.querySelector('input'); i.value = DD.plq || ''; ddFilterPl(pk, i.value); });
}
const ddFilterPl = (pk, q) => { const w = ddNorm(q).split(/\s+/).filter(Boolean); let n = 0;
  for (const b of pk.querySelectorAll(':scope > button')) { const ok = !w.length || w.every(x => ddNorm(b.textContent).includes(x)); b.hidden = !ok; if (ok) n++; }
  const e = pk.nextElementSibling; if (e && e.classList.contains('dd-none')) e.hidden = n > 0; };
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); queueMicrotask(ddApply); }; });
document.addEventListener('click', e => {
  const t = e.target.closest('[data-ddt]');
  if (t) { e.preventDefault(); e.stopImmediatePropagation(); const sig = t.closest('.dd').dataset.dd; DD = DD.open === sig ? {open: '', q: ''} : {open: sig, q: '', focus: !matchMedia('(pointer: coarse)').matches}; return render(); }
  if (e.target.closest('.dd-list > button')) { DD = {open: '', q: ''}; return; } // chosen: the original handler saves it, the list closes
  if (e.target.closest('[data-mvto]')) DD.plq = '';
}, true);
document.addEventListener('input', e => {
  const i = e.target; if (!i.matches || !i.matches('[data-ddq]')) return;
  if (i.dataset.ddq === 'pl') { DD.plq = i.value; const pk = i.closest('.dd-q').nextElementSibling; if (pk) ddFilterPl(pk, i.value); return; }
  DD.q = i.value; DD.focus = true; const l = i.closest('.dd').querySelector('.dd-list'); if (l) ddFilter(l, i.value);
});
document.head.insertAdjacentHTML('beforeend', '<style>.dd{display:flex;flex-direction:column;gap:8px}.dd-btn{display:flex;align-items:center;gap:8px;width:100%;min-height:50px;padding:0 14px;border-radius:14px;border:1.5px solid var(--ctl-line);background:var(--card);color:var(--ink);font:600 15px/1.25 var(--font-text);text-align:left;cursor:pointer}'
  + '.dd-btn span{flex:1;min-width:0}.dd-btn .ph{color:var(--muted);font-weight:500}.dd-btn svg{flex:none;color:var(--muted);transform:rotate(90deg);transition:transform .15s}.dd.open .dd-btn svg{transform:rotate(-90deg)}.dd-btn[disabled]{opacity:.55;cursor:default}'
  + '.dd-panel{display:flex;flex-direction:column;gap:8px;padding:8px;border-radius:16px;background:var(--soft)}.dd-q{margin:0}.dd-panel .dd-list{display:flex;flex-direction:column;flex-wrap:nowrap;gap:4px;max-height:300px;overflow:auto;overscroll-behavior:contain}'
  + '.dd-list>.bl-chip{justify-content:flex-start;width:100%;border-radius:12px;text-align:left}.dd-list>.bl-chip[hidden]{display:none}.dd-none{margin:4px 6px;color:var(--muted);font:500 13.5px/1.3 var(--font-text)}.plpick>button[hidden]{display:none}</style>');
