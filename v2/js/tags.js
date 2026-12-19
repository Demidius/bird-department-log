// tags.js — card tags (owner's request, 18.12.2026). Each department has its own list (table card_tags: name, colour, sort);
// an animal card holds several (collection.tags, ids). «Więcej → Tagi»: create, rename (tap the name), colour (tap the dot),
// reorder (↑ ↓) and delete (it comes off every card — trigger card_tag_gone). The animal card has one «Tagi» row; tapped, a sheet
// lists every tag of the department with checkboxes, searches and creates a new one («Utwórz „…“»); the animals list shows them on each row and filters by them (st.tagF). Without the table nothing shows.
let tagsOn = false;
LOAD.card_tags = async () => { try { const r = await sb.from('card_tags').select('*').order('sort', {ascending: true}).range(0, 1999); tagsOn = !r.error; D.tags = r.data || []; } catch (x) { tagsOn = false; D.tags = []; } };
D.tags = D.tags || [];
const TAG_C = ['#6b7a74', '#c0392b', '#d68910', '#1e8449', '#2471a3', '#7d3c98', '#a04000', '#17a589'];
const tagDep = () => { const o = visibleDepartments(); return o.includes(st.tagDep) ? st.tagDep : o[0] || 'ptaszarnia'; };
const tagsOfDep = d => (D.tags || []).filter(t => (t.department || 'ptaszarnia') === d).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
const tagById = id => (D.tags || []).find(t => t.id === id);
const anTags = a => (a.tags || []).map(tagById).filter(Boolean).sort((x, y) => x.sort - y.sort);
const tagChip = (t, extra = '') => `<span class="tagc" style="--tc:${TAG_C[t.color] || TAG_C[0]}" ${extra}>${esc(t.name)}</span>`;

/* ---------- «Więcej → Tagi» ---------- */
const _moreScreenTg = moreScreen;
moreScreen = function () {
  const h = _moreScreenTg(); if (!tagsOn) return h;
  const row = `<button class="mrow" data-scr="tags"><span class="mic2">${ic('tag', 20)}</span><span class="mt"><b>${L('Tagi', 'Теги', 'Tags')}</b><small>${L('etykiety kart, np. dowód rzeczowy', 'метки карточек, напр. вещдок', 'card labels, e.g. evidence')}</small></span><em>${tagsOfDep(tagDep()).length}</em><span class="chev">${ic('chev', 16, 2.4)}</span></button>`;
  const i = h.indexOf('data-scr="archive"'), j = i < 0 ? -1 : h.indexOf('</button>', i);
  return j < 0 ? h : h.slice(0, j + 9) + row + h.slice(j + 9);
};
function tagsScreen() {
  const d = tagDep(), list = tagsOfDep(d), w = canWrite(), deps = visibleDepartments();
  const n = t => D.an.filter(a => (a.tags || []).includes(t.id)).length;
  const rows = list.map((t, i) => `<div class="tgrow2">
    <button class="tgdot" style="--tc:${TAG_C[t.color] || TAG_C[0]}" ${w ? `data-tgcol="${t.id}"` : 'disabled'} aria-label="${L('Kolor', 'Цвет', 'Colour')}"></button>
    ${st.tagRen === t.id ? `<input class="inp" id="tgren" maxlength="40" value="${esc(t.name)}"><button class="bl-btn solid" data-tgrenok="${t.id}">${L('Zapisz', 'Сохранить', 'Save')}</button>`
      : `<button class="tgname" ${w ? `data-tgren="${t.id}"` : 'disabled'}><b>${esc(t.name)}</b><small>${n(t)} ${L('kart', 'карточек', 'cards')}</small></button>`}
    ${w && st.tagRen !== t.id ? `<button class="bl-x sm" data-tgmv="${t.id}" data-dir="-1" ${i ? '' : 'disabled'} aria-label="${L('W górę', 'Вверх', 'Up')}">${ic('chev', 14, 2.6)}</button><button class="bl-x sm dn" data-tgmv="${t.id}" data-dir="1" ${i < list.length - 1 ? '' : 'disabled'} aria-label="${L('W dół', 'Вниз', 'Down')}">${ic('chev', 14, 2.6)}</button><button class="bl-x sm" data-tgdel="${t.id}" aria-label="${L('Usuń', 'Удалить', 'Delete')}">${ic('x', 14, 2.6)}</button>` : ''}
  </div>`).join('');
  return `${head(L('Tagi', 'Теги', 'Tags'))}<div class="scroll tgscr">
  ${deps.length > 1 ? `<div class="bl-chips">${deps.map(x => `<button class="bl-chip phrase" data-tgdep="${x}" aria-pressed="${x === d}">${esc(departmentName(x))}</button>`).join('')}</div>` : ''}
  <p class="tip">${L('Tagi działu — przypisz je kartom zwierząt (w karcie: «+ Tag»). Kolejność z tej listy obowiązuje wszędzie.', 'Теги отдела — назначай их карточкам животных (в карточке: «+ Tag»). Порядок из этого списка действует везде.', 'Department tags — put them on animal cards (in a card: «+ Tag»). This order is used everywhere.')}</p>
  ${w ? `<div class="tgadd"><input class="inp" id="tgnew" maxlength="40" placeholder="${L('Nowy tag, np. Planowany wywóz', 'Новый тег, напр. Планируемая отправка', 'New tag, e.g. Planned transfer')}"><button class="bl-btn solid" data-tgadd="1">${ic('plus', 18, 2.6)}${L('Dodaj', 'Добавить', 'Add')}</button></div>` : ''}
  <div class="tglist">${rows || `<p class="empty">${L('Brak tagów', 'Тегов пока нет', 'No tags yet')}</p>`}</div></div>`;
}
const _nowScreenTg = nowScreen;
nowScreen = function () { return st.scr === 'tags' ? tagsScreen() : _nowScreenTg(); };

/* ---------- animal card: one «Tagi» row; tapped — a sheet with every tag of the department (owner's redesign, 18.12.2026) ---------- */
const _animalCardTg = animalCard;
animalCard = function () {
  const h = _animalCardTg(), a = anById(st.ani); if (!a || !tagsOn) return h;
  const mine = anTags(a), w = canWrite(); if (!mine.length && !w) return h;
  const inner = `${ic('tag', 18)}<span class="tagline-l">${mine.length ? mine.map(t => tagChip(t)).join('') : `<em>${L('Dodaj tagi', 'Добавить теги', 'Add tags')}</em>`}</span>${w ? ic('chev', 16, 2.4) : ''}`;
  const box = w ? `<button type="button" class="tagline" data-tagsheet="${a.id}" aria-label="${L('Tagi', 'Теги', 'Tags')}">${inner}</button>` : `<div class="tagline">${inner}</div>`;
  const i = h.indexOf('</dl>'); return i < 0 ? h : h.slice(0, i + 5) + box + h.slice(i + 5);
};
function tagSheet() {
  const a = anById(st.tagSheet); if (!a) return '';
  const dep = a.department || 'ptaszarnia', all = tagsOfDep(dep), q = st.tagQ || '';
  const rows = all.map(t => { const on = (a.tags || []).includes(t.id);
    return `<button type="button" class="tgpick${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" data-tagtog="${t.id}" data-tgn="${esc(key(t.name))}" style="--tc:${TAG_C[t.color] || TAG_C[0]}"><span class="box">${on ? ic('check', 14, 3) : ''}</span><i class="tgdot2"></i><b>${esc(t.name)}</b></button>`; }).join('');
  return `<div class="scrim" data-tagclose="1"></div><div class="bl-sheet tagsheet" role="dialog" aria-label="${L('Tagi', 'Теги', 'Tags')}"><div class="grip"></div>
  <div class="head"><h3>${ic('tag', 20)}${L('Tagi', 'Теги', 'Tags')}</h3><button class="bl-x" data-tagclose="1" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 18)}</button></div>
  <label class="kwsearch">${ic('search', 18)}<input class="inp" id="tagq" type="search" maxlength="40" value="${esc(q)}" placeholder="${L('Szukaj lub utwórz tag…', 'Найти или создать тег…', 'Find or create a tag…')}" autocomplete="off"></label>
  <div class="tgpicks">${rows}<button type="button" class="tgpick tgnew" data-tgcreate="1" hidden>${ic('plus', 16, 2.6)}<b></b></button>${all.length ? '' : `<p class="tip">${L('W dziale nie ma jeszcze tagów — wpisz nazwę powyżej.', 'В отделе ещё нет тегов — впиши название выше.', 'No tags in the department yet — type a name above.')}</p>`}</div>
  <div class="tgfoot"><button class="lnkb" data-scr="tags">${L('Zarządzaj tagami', 'Управлять тегами', 'Manage tags')}</button><button class="bl-btn solid" data-tagclose="1">${L('Gotowe', 'Готово', 'Done')}</button></div></div>`;
}
// the search filters the rows in place; a name that is not on the list offers «Utwórz „…“»
function tagFilter(inp) {
  const box = inp.closest('.tagsheet'); if (!box) return; st.tagQ = inp.value;
  const q = key(inp.value.replace(/\s+/g, ' ').trim()); let exact = false;
  box.querySelectorAll('[data-tgn]').forEach(r => { const ok = !q || r.dataset.tgn.includes(q); r.hidden = !ok; if (r.dataset.tgn === q) exact = true; });
  const nb = box.querySelector('[data-tgcreate]'); if (nb) { nb.hidden = !q || exact || !canWrite(); nb.querySelector('b').textContent = L('Utwórz', 'Создать', 'Create') + ' „' + inp.value.replace(/\s+/g, ' ').trim() + '“'; }
}
document.addEventListener('input', e => { if (e.target.id === 'tagq') tagFilter(e.target); });
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () {
    _r(); const app = document.querySelector('#app > .app') || document.querySelector('.cardscr');
    if (st.tagSheet && st.scr === 'card' && app) { const host = document.querySelector('.cardscr') || app; host.insertAdjacentHTML('beforeend', tagSheet()); const i = document.getElementById('tagq'); if (i && i.value) tagFilter(i); }
  };
  const _g = go; go = function (o) { if (o && o.scr) { st.tagSheet = null; st.tagQ = ''; } return _g(o); };
});

/* ---------- animals list: tags on the rows, filter ---------- */
const _animalRowsTg = animalRows;
animalRows = function (list, checks) {
  let h = _animalRowsTg(list, checks); if (!tagsOn) return h;
  for (const a of list) { const t = anTags(a); if (!t.length) continue;
    const i = h.indexOf(`data-ani="${a.id}"`), j = i < 0 ? -1 : h.indexOf('</small>', i);
    if (j >= 0) h = h.slice(0, j + 8) + `<span class="tagrow">${t.map(x => tagChip(x)).join('')}</span>` + h.slice(j + 8); }
  return h;
};
const _animalsByPlaceTg = animalsByPlace;
animalsByPlace = function (checks, q) {
  // the animals list uses st.tagF, «Które zwierzę?» st.wtagF (19.12.2026: tags in the quick picker too)
  const f = checks ? (st.wtagF instanceof Set ? st.wtagF : null) : st.scr === 'animals' && st.tagF instanceof Set ? st.tagF : null; if (!f || !f.size) return _animalsByPlaceTg(checks, q);
  const list = anActive().filter(a => [...f].every(id => (a.tags || []).includes(id)) && (!q || anHay(a).includes(q))).sort((a, b) => anLine(a).localeCompare(anLine(b), undefined, {numeric: true}));
  return `<div class="bl-pg pgck"><span>${[...f].map(tagById).filter(Boolean).map(t => esc(t.name)).join(' + ')}</span><span class="pgr">${list.length}</span></div>${list.length ? animalRows(list, checks) : `<p class="empty">${L('Brak kart z tym tagiem', 'Нет карточек с этим тегом', 'No cards with this tag')}</p>`}`;
};
const _stepWhoTg = stepWho;
stepWho = function () {
  const h = _stepWhoTg(); if (!tagsOn) return h;
  const tags = visibleDepartments().flatMap(tagsOfDep).filter(t => D.an.some(a => a.status !== 'out' && (a.tags || []).includes(t.id))); if (!tags.length) return h;
  const f = st.wtagF instanceof Set ? st.wtagF : new Set();
  const row = `<div class="bl-chips tagfilter">${tags.map(t => `<button class="bl-chip phrase tagopt" style="--tc:${TAG_C[t.color] || TAG_C[0]}" data-wtagf="${t.id}" aria-pressed="${f.has(t.id)}">${esc(t.name)}</button>`).join('')}</div>`;
  return h.replace('<div class="plist">', row + '<div class="plist">');
};
const _listScreenTg = listScreen;
listScreen = function (kind) {
  const h = _listScreenTg(kind); if (kind !== 'animals' || !tagsOn) return h;
  const tags = visibleDepartments().flatMap(tagsOfDep).filter(t => D.an.some(a => a.status !== 'out' && (a.tags || []).includes(t.id))); if (!tags.length) return h;
  const f = st.tagF instanceof Set ? st.tagF : new Set();
  const row = `<div class="bl-chips tagfilter">${tags.map(t => `<button class="bl-chip phrase tagopt" style="--tc:${TAG_C[t.color] || TAG_C[0]}" data-tagf="${t.id}" aria-pressed="${f.has(t.id)}">${esc(t.name)}</button>`).join('')}</div>`;
  const i = h.indexOf('</label>', h.indexOf('id="lq"')); return i < 0 ? h : h.slice(0, i + 8) + row + h.slice(i + 8);
};

/* ---------- actions ---------- */
async function tagSave(q, done) { try { must(await q); await LOAD.card_tags(); if (done) done(); } catch (x) { toast(errText(x)); } render(); }
window.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-tgdep],[data-tgadd],[data-tgcol],[data-tgren],[data-tgrenok],[data-tgmv],[data-tgdel],[data-tagsheet],[data-tagclose],[data-tgcreate],[data-tagtog],[data-tagf],[data-wtagf]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const d = b.dataset;
  if (d.tgdep) { st.tagDep = d.tgdep; st.tagRen = null; return render(); }
  if (d.wtagf) { const f = st.wtagF instanceof Set ? st.wtagF : (st.wtagF = new Set()); f.has(d.wtagf) ? f.delete(d.wtagf) : f.add(d.wtagf); return render(); }
  if (d.tagf) { const f = st.tagF instanceof Set ? st.tagF : (st.tagF = new Set()); f.has(d.tagf) ? f.delete(d.tagf) : f.add(d.tagf); return render(); }
  if (d.tagsheet) { st.tagSheet = d.tagsheet; st.tagQ = ''; render(); return; }
  if (d.tagclose) { st.tagSheet = null; st.tagQ = ''; return render(); }
  if (!canWrite()) return;
  if (d.tgcreate) { // a new tag of the card's department, put on the card at once
    const a = anById(st.tagSheet); if (!a) return; const dep = a.department || 'ptaszarnia', list = tagsOfDep(dep), name = String(st.tagQ || '').replace(/\s+/g, ' ').trim(); if (!name) return;
    try { const t = must(await sb.from('card_tags').insert({department: dep, name, color: list.length % TAG_C.length, sort: (list.length ? Math.max(...list.map(x => x.sort)) : 0) + 1, created_by: me}).select('*').single());
      await LOAD.card_tags(); const next = [...new Set([...(a.tags || []), t.id])]; a.tags = next; st.tagQ = '';
      must(await sb.from('collection').update({tags: next}).eq('id', a.id).select('id').single()); } catch (x) { toast(errText(x)); }
    return render();
  }
  if (d.tagtog) {
    const a = anById(st.tagSheet || st.ani); if (!a) return; const cur = new Set(a.tags || []); cur.has(d.tagtog) ? cur.delete(d.tagtog) : cur.add(d.tagtog);
    const next = [...cur]; a.tags = next; render();
    try { must(await sb.from('collection').update({tags: next}).eq('id', a.id).select('id').single()); } catch (x) { toast(errText(x)); await LOAD.collection(); render(); }
    return;
  }
  const dep = tagDep(), list = tagsOfDep(dep);
  if (d.tgadd) {
    const inp = document.getElementById('tgnew'), name = String(inp && inp.value || '').replace(/\s+/g, ' ').trim(); if (!name) return inp && inp.focus();
    if (list.some(t => key(t.name) === key(name))) return toast(L('Taki tag już jest', 'Такой тег уже есть', 'This tag already exists'));
    return tagSave(sb.from('card_tags').insert({department: dep, name, color: list.length % TAG_C.length, sort: (list.length ? Math.max(...list.map(t => t.sort)) : 0) + 1, created_by: me}).select('id').single());
  }
  if (d.tgcol) { const t = tagById(d.tgcol); return t && tagSave(sb.from('card_tags').update({color: (t.color + 1) % TAG_C.length}).eq('id', t.id).select('id').single()); }
  if (d.tgren) { st.tagRen = d.tgren; render(); const i = document.getElementById('tgren'); if (i) { i.focus(); i.select(); } return; }
  if (d.tgrenok) { const v = String((document.getElementById('tgren') || {}).value || '').replace(/\s+/g, ' ').trim(); if (!v) return;
    if (list.some(t => t.id !== d.tgrenok && key(t.name) === key(v))) return toast(L('Taki tag już jest', 'Такой тег уже есть', 'This tag already exists'));
    return tagSave(sb.from('card_tags').update({name: v}).eq('id', d.tgrenok).select('id').single(), () => { st.tagRen = null; }); }
  if (d.tgmv) { const i = list.findIndex(t => t.id === d.tgmv), j = i + (+d.dir); if (i < 0 || j < 0 || j >= list.length) return;
    const order = list.slice(); [order[i], order[j]] = [order[j], order[i]];
    order.forEach((t, k) => { t.sort = k + 1; }); render();
    try { for (const t of order) must(await sb.from('card_tags').update({sort: t.sort}).eq('id', t.id).select('id').single()); } catch (x) { toast(errText(x)); }
    await LOAD.card_tags(); return render(); }
  if (d.tgdel) { const t = tagById(d.tgdel); if (!t) return; const n = D.an.filter(a => (a.tags || []).includes(t.id)).length;
    if (!(await askConfirm(L('Usunąć tag?', 'Удалить тег?', 'Delete the tag?'), n ? L(`«${t.name}» zniknie z ${n} kart.`, `«${t.name}» пропадёт с ${n} карточек.`, `«${t.name}» will be removed from ${n} cards.`) : `«${t.name}»`, L('Usuń', 'Удалить', 'Delete'), true))) return;
    return tagSave(sb.from('card_tags').delete().eq('id', t.id).select('id').single(), async () => { await LOAD.collection(); toast(L('Usunięto', 'Удалено', 'Deleted')); }); }
}, true);
document.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.id === 'tagq') { const n = document.querySelector('[data-tgcreate]:not([hidden])'), one = [...document.querySelectorAll('.tagsheet [data-tagtog]:not([hidden])')]; e.preventDefault(); if (n) n.click(); else if (one.length === 1) one[0].click(); return; } if (e.target.id === 'tgnew') document.querySelector('[data-tgadd]')?.click(); if (e.target.id === 'tgren') document.querySelector('[data-tgrenok]')?.click(); });
// a new «Które zwierzę?» starts without tag filters
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-menu="animal"]')) st.wtagF = null; }, true);
