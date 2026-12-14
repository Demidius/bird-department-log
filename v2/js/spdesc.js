// Species card order: header (photo, name, names, status) → «W dziale» → «Opis gatunku» → photos → department notes → latest records.
// «Opis gatunku» holds all the facts (taxonomy, size, life span, incubation, age stages…), «Missing data» and the wild / zoo
// descriptions; it starts folded (each time another species is opened), a tap on its title unfolds it.
const spdescOpen = () => st.spDescOpen === st.sp;
const _speciesCardSd = speciesCard;
speciesCard = function () {
  let h = _speciesCardSd.apply(this, arguments); if (!spBy(st.sp)) return h;
  const sec = t => h.indexOf(`<div class="sec"><span>${t}`);
  let facts = '', gaps = '';
  const d = h.indexOf('<dl class="ffacts">'); if (d >= 0) { const e = h.indexOf('</dl>', d) + 5; facts = h.slice(d, e); h = h.slice(0, d) + h.slice(e); }
  const g = h.indexOf('<button class="gaps"'); if (g >= 0) { const e = h.indexOf('</button>', g) + 9; gaps = h.slice(g, e); h = h.slice(0, g) + h.slice(e); }
  const ph = sec(L('Zdjęcia', 'Фотографии', 'Photos')), op = sec(L('Opis gatunku', 'Описание вида', 'Description')), nt = sec(L('Notatki działu', 'Заметки отдела', 'Department notes'));
  if (ph < 0 || op < ph || nt < op) return h;
  const body = h.slice(h.indexOf('</div>', op) + 6, nt), open = spdescOpen();
  const head = `<button class="sec spdesc" data-spdesc aria-expanded="${open}"><span class="spchev">${ic('chev', 16, 2.4)}</span><span>${L('Opis gatunku', 'Описание вида', 'Description')}</span><span></span></button>`;
  const desc = head + (open ? `<div class="spdescb">${facts}${gaps}${body}</div>` : '');
  return h.slice(0, ph) + desc + h.slice(ph, op) + h.slice(nt);
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-spdesc]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  st.spDescOpen = spdescOpen() ? null : st.sp; render();
}, true);
document.head.insertAdjacentHTML('beforeend', '<style>'
  + 'button.sec.spdesc{width:calc(100% - 4px);box-sizing:border-box;border-top:0;border-left:0;border-right:0;background:none;text-align:left;align-items:center;justify-content:flex-start;gap:8px;cursor:pointer;-webkit-tap-highlight-color:transparent}'
  + '.spdesc .spchev{display:inline-flex;transition:transform .15s;color:var(--muted)}.spdesc[aria-expanded=true] .spchev{transform:rotate(90deg)}'
  + '.spdescb>.ffacts{margin-top:4px}.spdescb>.gaps{margin:10px 0 4px}'
  + '</style>');
