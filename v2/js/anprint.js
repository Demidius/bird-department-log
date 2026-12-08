// anprint.js — v2: the animal card — journal filter by group and a PDF of the card (report.js preview / print; loads after planntf.js, before main.js).
// 1) Journal of the animal card: chips «All · Health · Observation · Breeding · Husbandry · Department» (only groups it has, with counts);
//    one or several on → the journal (and its expected events) shows only those. Kept per session (st.anf), not per animal.
// 2) «PDF» button in the card's top bar → a window: groups (starts as the journal filter), photos of records or not → a preview of the card as a
//    document: photo, names, every fact of the card, note, parents, ongoing tasks, same enclosure, card photos, expected events and the whole
//    journal of the chosen groups day by day (details, note, author, comments). «Save PDF» prints only the document (report.js repPrint).
// The phone «back» button closes the preview, then the window.
const anfOn = () => Array.isArray(st.anf) && st.anf.length ? st.anf : null;
const anfIn = (g, sel) => !sel || sel.includes(g);
const anRecsAll = a => recsOf(a).slice().sort((x, y) => y.at - x.at);
function anfChips(a) {
  const all = anRecsAll(a), sel = anfOn(), per = GROUPS.map(g => [g, all.filter(r => kGroup(r.k) === g.id).length]).filter(x => x[1]);
  if (per.length < 2 && !sel) return '';
  return `<div class="bl-chips anf"><button class="bl-chip" data-anf="all" aria-pressed="${!sel}">${L('Wszystko', 'Всё', 'All')}</button>${per.map(([g, n]) => `<button class="bl-chip g-${g.id}" data-anf="${g.id}" aria-pressed="${!!sel && sel.includes(g.id)}">${ic(g.ic, 15)}${g.n()}<em>${n}</em></button>`).join('')}</div>`;
}
const _animalCardF = animalCard;
animalCard = function () {
  const a = anById(st.ani), sel = anfOn(); if (!a) return _animalCardF();
  let h;
  if (sel) { // the journal list of the card: only the chosen groups (taken from all records, not only the first 60)
    const _rbd = recsByDay; recsByDay = function () { return _rbd(anRecsAll(a).filter(r => sel.includes(kGroup(r.k))).slice(0, 60)); };
    try { h = _animalCardF(); } finally { recsByDay = _rbd; }
    h = h.replace(/<div class="bl-day log-day">[^<]*<\/div><button class="bl-rec g-(\w+) guessrow[\s\S]*?<\/button>/g, (m, g) => sel.includes(g) ? m : '');
  } else h = _animalCardF();
  // print button (left of the bell), chips under the «Journal» header
  const i = h.indexOf('<div class="topbar">'), j = i < 0 ? -1 : h.indexOf('</span>', i);
  if (j >= 0) { const k = j + 7, ph = '<span style="width:40px"></span>'; h = h.slice(0, k) + repBtn('data-anpdf="1"', L('PDF karty zwierzęcia', 'PDF карточки животного', 'Animal card PDF')) + (h.startsWith(ph, k) ? h.slice(k + ph.length) : h.slice(k)); }
  const t = `<div class="sec"><span>${L('Dziennik', 'Журнал', 'Journal')}</span><span>`, s = h.lastIndexOf(t); if (s < 0) return h;
  const e = h.indexOf('</div>', s) + 6, n = anRecsAll(a).filter(r => anfIn(kGroup(r.k), sel)).length;
  let head = h.slice(s, e); if (sel) head = head.replace(/<span>\d+<\/span><\/div>$/, `<span>${n} / ${anRecsAll(a).length}</span></div>`);
  let rest = h.slice(e);
  if (sel && !n) rest = rest.replace('<div class="stack">', `<div class="stack"><p class="empty">${L('Brak wpisów w wybranych grupach', 'В выбранных группах записей нет', 'No records in the chosen groups')}</p>`);
  return h.slice(0, s) + head + anfChips(a) + rest;
};

/* the document */
const anParse = html => new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
async function anDoc(o) {
  const a = anById(o.a), s = spBy(a.species_id), sel = o.g.length ? o.g : null, d = anParse(animalCardBase(a));
  const facts = [...d.querySelectorAll('.bl-facts > div')].map(x => [(x.querySelector('dt') || {}).textContent || '', ((x.querySelector('dd') || {}).textContent || '').trim()]).filter(x => x[0] && x[1] && x[1] !== '—');
  const par = (a.parents || []).map(anById).filter(Boolean), plc = plByName(anEncl(a)), mates = plc ? anOfPlace(plc).filter(x => x.id !== a.id) : [];
  if (par.length) facts.push([L('Rodzice', 'Родители', 'Parents'), par.map(p => anLine(p)).join(', ')]);
  facts.push([L('Status', 'Статус', 'Status'), a.status === 'out' ? L('archiwum', 'архив', 'archive') : L('w kolekcji', 'в коллекции', 'in collection')]);
  const recs = anRecsAll(a).filter(r => anfIn(kGroup(r.k), sel)).sort((x, y) => x.at - y.at);
  const going = taskCards().filter(x => x.a && x.a.id === a.id && anfIn(x.g, sel));
  const ex = typeof animalExpected === 'function' ? animalExpected(a).filter(e => anfIn(e.g, sel) && e.at >= today0()) : [];
  const card = phOf('bird', a.id).slice().sort((x, y) => String(y.created_at).localeCompare(String(x.created_at)));
  await ensureUrls(card.map(p => thumbOf(p.path)).concat(o.ph ? recs.flatMap(r => phOf('record', r.id).map(p => thumbOf(p.path))) : []));
  const main = card.length ? urls.get(thumbOf(card[0].path)) : (spInfo(s).photo || {}).thumb;
  let day = '', body = '';
  for (const r of recs) { const k = dayKey(r.at); if (k !== day) { day = k; body += `<h3 class="rpday">${esc(repDateL(r.at))}</h3>`; } body += repRec(r, o.ph); }
  const per = GROUPS.map(g => [g, recs.filter(r => kGroup(r.k) === g.id).length]).filter(x => x[1]);
  const txt = x => [x.who, x.what, x.meta, x.meta2].filter(Boolean).map(v => String(v).replace(/<[^>]*>/g, '')).join(' · ');
  const html = `<div class="rphead">${main ? `<figure><img src="${esc(main)}" alt=""></figure>` : ''}<div>
  <p class="rpkind">${L('Karta zwierzęcia', 'Карточка животного', 'Animal card')}${sel ? ' · ' + sel.map(id => GROUPS.find(g => g.id === id).n()).join(', ') : ''}</p><h1>${esc(s ? spName(s) : a.name)}</h1>${s && s.latin ? `<p class="rplat">${esc(s.latin)}</p>` : ''}
  <p class="rpsum"><b>${esc(suffix(a) || a.name)}</b>${visibleDepartments().length > 1 ? ' · ' + esc(departmentName(a.department)) : ''}</p></div></div>
  ${facts.length ? `<table class="rptab">${repRows(facts)}</table>` : ''}
  ${a.note ? `<h2>${L('Notatka', 'Заметка', 'Note')}</h2><p class="rptx">${esc(a.note)}</p>` : ''}
  ${going.length ? `<h2>${L('Trwa teraz', 'Идёт сейчас', 'Ongoing')}</h2>${going.map(x => `<div class="rprec" style="border-left-color:${REP_G[x.g] || '#888'}"><p class="rpwho" style="margin:0">${esc(txt(x))}</p></div>`).join('')}` : ''}
  ${ex.length ? `<h2>${L('Spodziewane', 'Ожидается', 'Expected')}</h2><table class="rptab">${repRows(ex.map(e => [fDateY(e.at), e.label]))}</table>` : ''}
  ${mates.length && !sel ? `<h2>${L('W tej samej wolierze', 'В том же вольере', 'In the same enclosure')}</h2><p class="rptx">${mates.map(m => esc(anLine(m))).join(' · ')}</p>` : ''}
  ${card.length > 1 && !sel ? `<h2>${L('Zdjęcia', 'Фотографии', 'Photos')}</h2>${repImgs(card.slice(0, 8).map(p => urls.get(thumbOf(p.path))).filter(Boolean))}` : ''}
  <h2>${L('Dziennik', 'Журнал', 'Journal')}</h2>
  <p class="rpsum">${L('Wpisów', 'Записей', 'Records')}: <b>${recs.length}</b>${per.length > 1 ? ' · ' + per.map(([g, n]) => `<span style="color:${REP_G[g.id]}">${g.n()}: ${n}</span>`).join(' · ') : ''}</p>
  ${body || `<p class="rpmuted">${L('Brak wpisów', 'Записей нет', 'No records')}</p>`}${repFoot()}`;
  return {title: `${L('Karta', 'Карточка', 'Card')} — ${s ? spName(s) : ''} ${suffix(a) || a.name}`.replace(/\s+/g, ' ').trim(), html};
}
// the card as views.js draws it plus the extensions that add facts (age …), without this module's changes
function animalCardBase(a) { const k = st.ani, f = st.anf; st.ani = a.id; st.anf = null; try { return _animalCardF(); } finally { st.ani = k; st.anf = f; } }

/* the window: groups, photos */
function anpLayer() {
  const f = st.anpf, a = f && anById(f.a); if (!a) return '';
  const n = anRecsAll(a).filter(r => anfIn(kGroup(r.k), f.g.length ? f.g : null)).length;
  return `<div class="repscrim" data-anpclose="1"></div><div class="repm"><div class="head"><h3>${ic('pdf', 20)}${L('PDF karty zwierzęcia', 'PDF карточки животного', 'Animal card PDF')}</h3><button class="bl-x" data-anpclose="1">${ic('x', 18)}</button></div>
  <p class="rpwho" style="margin:0;font:600 14px/1.3 var(--font-text);color:var(--ink-2)">${esc(anLine(a))}</p>
  <div class="bl-field"><span>${L('Co wydrukować', 'Что печатать', 'What to print')}</span><div class="bl-chips"><button class="bl-chip" data-anpg="all" aria-pressed="${!f.g.length}">${L('Cała karta', 'Вся карточка', 'Whole card')}</button>${GROUPS.map(g => `<button class="bl-chip g-${g.id}" data-anpg="${g.id}" aria-pressed="${f.g.includes(g.id)}">${ic(g.ic, 15)}${g.n()}</button>`).join('')}</div></div>
  <div class="bl-field"><span>${L('Zdjęcia z wpisów', 'Фото из записей', 'Photos from records')}</span><div class="seg2"><button data-anpph="0" aria-pressed="${!f.ph}">${L('Bez zdjęć', 'Без фото', 'No photos')}</button><button data-anpph="1" aria-pressed="${!!f.ph}">${L('Ze zdjęciami', 'С фото', 'With photos')}</button></div></div>
  <p class="repcnt">${L('Wpisów w dzienniku', 'Записей в журнале', 'Journal records')}: <b>${n}</b></p>
  <button class="bl-btn solid wide repgo" data-anpmake="1">${ic('pdf', 18)}${L('Utwórz PDF', 'Сформировать PDF', 'Create PDF')}</button></div>`;
}
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () { _r(); const el = document.getElementById('app'), h = st.gate === 'app' && !st.rep ? anpLayer() : ''; if (el && h) el.insertAdjacentHTML('beforeend', `<div id="anpl">${h}</div>`); };
  const _g = go; go = function (o) { if (o && o.scr) st.anpf = null; return _g(o); };
});
addEventListener('popstate', e => { if (!st.anpf || st.rep) return; e.stopImmediatePropagation(); st.anpf = null; history.pushState({v2: 1, nav: navOf()}, ''); render(); });
const anTog = (list, id) => { if (id === 'all') return []; const l = list.includes(id) ? list.filter(x => x !== id) : list.concat(id); return l.length === GROUPS.length ? [] : l; };
document.addEventListener('click', e => {
  const t = e.target, b = t.closest && t.closest('[data-anf],[data-anpdf],[data-anpclose],[data-anpg],[data-anpph],[data-anpmake]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation(); const d = b.dataset;
  if (d.anf) { st.anf = anTog(anfOn() || [], d.anf); return render(); }
  if (d.anpdf) { const a = anById(st.ani); if (a) st.anpf = {a: a.id, g: (anfOn() || []).slice(), ph: 0}; return render(); }
  const f = st.anpf; if (!f) return;
  if (d.anpclose) { st.anpf = null; return render(); }
  if (d.anpg) { f.g = anTog(f.g, d.anpg); return render(); }
  if (d.anpph) { f.ph = +d.anpph; return render(); }
  if (d.anpmake) { const o = Object.assign({}, f); st.anpf = null; repOpen(anDoc, o); }
}, true);
document.head.insertAdjacentHTML('beforeend', '<style>.anf{gap:6px;margin:2px 0 8px}.anf .bl-chip{min-height:34px;font-size:13px;display:inline-flex;align-items:center;gap:5px}.anf .bl-chip em{font-style:normal;font-size:11.5px;opacity:.7}</style>');
