// asearch.js — advanced animal search (owner's request 19.12.2026). The quick search (animals list, «Które zwierzę?») finds by tags too
// (views.js anHay) and filters by tag chips (tags.js); the ⤢ button in its field opens this full-screen search:
//   • the text is looked for everywhere in the card: names, species (all languages, latin), Nr ZIMS / Nr KW, ring, chip, origin, state,
//     note, tags, enclosure, parents and every journal record of the animal (title, details, note); all words must be found;
//     each result says where («Notatka: …stan po …») with the match marked;
//   • filters: animals (active / archive / all), department, sex, tags, «Stan ogólny» of the latest assessment, «Przebieg» marks,
//     under treatment, under observation;
//   • sorting by anything the card has: name, species, enclosure, added, arrived, condition, length of illness, treatment since,
//     last record, last weighing, weight, Nr ZIMS, Nr KW, number of records, course mark — ascending or descending;
//   • from «Które zwierzę?» the rows have check boxes: what is ticked goes back to the picker («Gotowe»); from the list a row opens the card.
// State st.asr = {q, from: 'list' | 'pick', status, dep, sex: [], tags: [], cond: [], crs: [], rx, watch, sort, dir, lim, open};
// a navigation (go with scr) closes it.
BirdLog.icons.expand = BirdLog.icons.expand || '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>';
const AS_SORT = () => [
  ['name', L('Nazwa', 'Название', 'Name'), 1], ['species', L('Gatunek', 'Вид', 'Species'), 1], ['place', L('Woliera', 'Вольер', 'Enclosure'), 1],
  ['added', L('Dodano do aplikacji', 'Добавлено в приложение', 'Added to the app'), -1], ['arrived', L('Data przybycia', 'Дата поступления', 'Arrival date'), -1],
  ['cond', L('Stan (najgorszy pierwszy)', 'Состояние (худшие первыми)', 'Condition (worst first)'), -1], ['sick', L('Czas choroby', 'Длительность болезни', 'Length of illness'), -1],
  ['rx', L('Leczenie od', 'Лечение с', 'Treatment since'), 1], ['last', L('Ostatni wpis', 'Последняя запись', 'Last record'), -1],
  ['weigh', L('Ostatnie ważenie', 'Последнее взвешивание', 'Last weighing'), -1], ['mass', L('Masa', 'Масса', 'Weight'), -1],
  ['zims', 'Nr ZIMS', 1], ['kw', 'Nr KW', 1], ['recs', L('Liczba wpisów', 'Число записей', 'Number of records'), -1], ['crs', L('Przebieg', 'Течение', 'Course'), -1]];
const asNew = (from, q) => ({q: q || '', from, status: 'active', dep: '', sex: [], tags: [], cond: [], crs: [], rx: false, watch: false, sort: 'name', dir: 1, lim: 150, open: false});
// facts used by filters, sorting and the row line
function asFacts(a, recs) {
  const sc = recs.filter(r => r.k === 'score' && Array.isArray(r.f?.scales) && r.f.scales.some(scValid)).sort((x, y) => x.at - y.at);
  const last = sc[sc.length - 1], gi = last ? last.f.scales.findIndex(s => scId(s) === 'general') : -1;
  const gen = gi >= 0 && Number.isInteger(last.f.ratings?.[gi]) && last.f.ratings[gi] >= 0 ? last.f.ratings[gi] : -1;
  const lvl = last ? stLevel(last) : null;
  const rx = activeTreatments().filter(x => key(x.r.bird) === key(a.name) && x.r.department === a.department);
  const rxSince = rx.length ? Math.min(...rx.map(x => x.r.at)) : null;
  const watching = recs.some(r => r.k === 'watch' && !D.rec.some(e => e.k === 'wend' && e.f.of === r.id) && (!r.f.until || new Date(r.f.until).getTime() >= today0()));
  const cr = typeof crsNow === 'function' ? crsNow(a) : null, crx = cr && crsBy(cr.f.c);
  // ill since: the earliest of — active treatment, the current alarming course mark, the streak of assessments worse than «normal»
  let streak = null; for (let i = sc.length - 1; i >= 0; i--) { const l = stLevel(sc[i]); if (l != null && l > 0) streak = sc[i].at; else break; }
  const since = [rxSince, crx && crx.alert ? cr.at : null, streak].filter(x => x != null);
  const wp = wcPoints(a), w = wp[wp.length - 1];
  return {gen, lvl, rxSince, watching, crs: crx ? crx.k : '', crsAlert: !!(crx && crx.alert), sick: since.length ? Math.min(...since) : null,
    last: recs.length ? Math.max(...recs.map(r => r.at)) : null, weighAt: w ? w.at : null, mass: w ? w.g : null, n: recs.length,
    added: a.created_at ? new Date(a.created_at).getTime() : null, arrived: a.arrived ? new Date(a.arrived).getTime() : null};
}
// where the words are: [label, text] of the card and of its records
function asFields(a, recs) {
  const s = spBy(a.species_id) || {}, out = [];
  const P = (l, t) => { if (t != null && String(t).trim()) out.push([l, String(t)]); };
  P(L('Nazwa', 'Название', 'Name'), [a.name, (a.names || []).join ? (a.names || []).join(' ') : ''].join(' '));
  P(L('Gatunek', 'Вид', 'Species'), [s.name_pl, s.name_ru, s.name_en, s.latin].filter(Boolean).join(' · '));
  P('Nr ZIMS', a.zims); P('Nr KW', a.kw); P(L('Znak / obrączka', 'Примета / кольцо', 'Mark / ring'), a.ring); P('Chip', a.chip);
  P(L('Woliera', 'Вольер', 'Enclosure'), plPathName(anEncl(a))); P(L('Pochodzenie', 'Происхождение', 'Origin'), a.origin);
  P(L('Stan zwierzęcia', 'Состояние животного', 'Animal condition'), a.state);
  if (typeof anTags === 'function') P(L('Tagi', 'Теги', 'Tags'), anTags(a).map(t => t.name).join(' · '));
  P(L('Rodzice', 'Родители', 'Parents'), (a.parents || []).map(id => { const p = anById(id); return p ? anLine(p) : ''; }).join(' · '));
  P(L('Notatka', 'Заметка', 'Note'), a.note);
  for (const r of recs.slice().sort((x, y) => y.at - x.at)) {
    let det = ''; try { det = (recDetails(r) || []).map(x => Array.isArray(x) ? x.join(': ') : String(x)).join(' · '); } catch (_) {}
    out.push([`${fDay(r.at)} · ${recTitle(r)}`, [det, r.note].filter(Boolean).join(' · ')]); // the label (title) is searched too
  }
  return out;
}
function asSnippet(text, term) {
  const k = key(text), i = k.indexOf(term); if (i < 0) return esc(text.slice(0, 90));
  const a = Math.max(0, i - 36), b = Math.min(text.length, i + term.length + 54);
  return (a ? '…' : '') + esc(text.slice(a, i)) + '<mark>' + esc(text.slice(i, i + term.length)) + '</mark>' + esc(text.slice(i + term.length, b)) + (b < text.length ? '…' : '');
}
function asResults() {
  const o = st.asr, terms = key(o.q).split(/\s+/).filter(Boolean);
  const pool = (o.status === 'out' ? D.an.filter(a => a.status === 'out') : o.status === 'all' ? D.an.slice() : anActive())
    .filter(a => !o.dep || a.department === o.dep)
    .filter(a => !o.sex.length || o.sex.includes(a.grp ? 'g' : a.sex || 'u'))
    .filter(a => !o.tags.length || o.tags.every(t => (a.tags || []).includes(t)));
  const out = [];
  for (const a of pool) {
    const recs = recsOf(a), fx = asFacts(a, recs);
    if (o.cond.length && !o.cond.includes(String(fx.gen))) continue;
    if (o.crs.length && !o.crs.includes(fx.crs || 'none')) continue;
    if (o.rx && fx.rxSince == null) continue;
    if (o.watch && !fx.watching) continue;
    let hit = null;
    if (terms.length) {
      const fields = asFields(a, recs), all = key(fields.map(f => f[0] + ' ' + f[1]).join(' \n '));
      if (!terms.every(t => all.includes(t))) continue;
      const f = fields.find(f => key(f[0] + ' ' + f[1]).includes(terms[0]));
      hit = f ? (key(f[1]).includes(terms[0]) ? [f[0], asSnippet(f[1], terms[0])] : [f[0].replace(/^/, ''), asSnippet(f[1] || f[0], terms[0])]) : null;
    }
    out.push({a, fx, hit});
  }
  const cmpS = (x, y) => String(x || '').localeCompare(String(y || ''), undefined, {numeric: true, sensitivity: 'base'});
  const num = v => v == null ? null : v;
  const val = {name: r => anLine(r.a), species: r => { const s = spBy(r.a.species_id); return s ? spName(s) : ''; }, place: r => plPathName(anEncl(r.a)),
    added: r => num(r.fx.added), arrived: r => num(r.fx.arrived), cond: r => r.fx.lvl, sick: r => r.fx.sick == null ? null : -r.fx.sick,
    rx: r => num(r.fx.rxSince), last: r => num(r.fx.last), weigh: r => num(r.fx.weighAt), mass: r => num(r.fx.mass), zims: r => r.a.zims || null, kw: r => r.a.kw || null,
    recs: r => r.fx.n, crs: r => ({decide: 5, noeffect: 4, worse: 3, stable: 2, better: 1})[r.fx.crs] || null}[o.sort] || (r => anLine(r.a));
  out.sort((x, y) => {
    const a = val(x), b = val(y);
    if (a == null && b == null) return cmpS(anLine(x.a), anLine(y.a));
    if (a == null) return 1; if (b == null) return -1; // empty values last either way
    const c = typeof a === 'number' && typeof b === 'number' ? a - b : cmpS(a, b);
    return (c || cmpS(anLine(x.a), anLine(y.a))) * (c ? o.dir : 1);
  });
  return out;
}
// what the sorting is by, shown on the row
function asVal(r) {
  const o = st.asr, fx = r.fx, d = ms => Math.max(0, Math.round((Date.now() - ms) / DAY));
  switch (o.sort) {
    case 'added': return fx.added ? L('dodano ', 'добавлено ', 'added ') + fDay(fx.added) : '';
    case 'arrived': return fx.arrived ? L('przybył ', 'поступил ', 'arrived ') + fDay(fx.arrived) : '';
    case 'cond': return r.a.state || '';
    case 'sick': return fx.sick ? L(`choruje od ${d(fx.sick)} dni`, `болеет ${d(fx.sick)} дн.`, `ill for ${d(fx.sick)} days`) : '';
    case 'rx': return fx.rxSince ? L('leczenie od ', 'лечение с ', 'treated since ') + fDay(fx.rxSince) : '';
    case 'last': return fx.last ? L('ostatni wpis ', 'последняя запись ', 'last record ') + fDay(fx.last) : '';
    case 'weigh': return fx.weighAt ? L('ważenie ', 'взвешивание ', 'weighed ') + fDay(fx.weighAt) : '';
    case 'mass': return fx.mass != null ? wcFmtW(fx.mass, fx.mass >= 2000) : '';
    case 'recs': return L(`${fx.n} wpisów`, `${fx.n} записей`, `${fx.n} records`);
    case 'crs': return fx.crs ? crsBy(fx.crs).n : '';
    default: return '';
  }
}
function asScreen() {
  const o = st.asr, res = asResults(), pick = o.from === 'pick', sorts = AS_SORT();
  const chip = (k, v, t, on, style = '') => `<button type="button" class="bl-chip phrase" data-asf="${k}" data-v="${esc(v)}" aria-pressed="${on}"${style}>${t}</button>`;
  const multi = (k, list) => list.map(([v, t, s]) => chip(k, v, t, o[k].includes(v), s ? ` style="${s}"` : '')).join('');
  const deps = visibleDepartments();
  const tags = typeof tagsOfDep === 'function' ? deps.flatMap(tagsOfDep) : [];
  const nf = [o.status !== 'active', !!o.dep, o.sex.length, o.tags.length, o.cond.length, o.crs.length, o.rx, o.watch].filter(Boolean).length;
  const filters = `<div class="asfilters">
    <div class="asfrow"><span>${L('Zwierzęta', 'Животные', 'Animals')}</span><div class="bl-chips">${[['active', L('Aktywne', 'Активные', 'Active')], ['out', L('Archiwum', 'Архив', 'Archive')], ['all', L('Wszystkie', 'Все', 'All')]].map(([v, t]) => chip('status', v, t, o.status === v)).join('')}</div></div>
    ${deps.length > 1 ? `<div class="asfrow"><span>${L('Dział', 'Отдел', 'Department')}</span><div class="bl-chips">${chip('dep', '', L('Wszystkie', 'Все', 'All'), !o.dep)}${deps.map(d => chip('dep', d, esc(departmentName(d)), o.dep === d)).join('')}</div></div>` : ''}
    <div class="asfrow"><span>${L('Płeć', 'Пол', 'Sex')}</span><div class="bl-chips">${multi('sex', [['m', '♂ ' + L('samiec', 'самец', 'male')], ['f', '♀ ' + L('samica', 'самка', 'female')], ['u', L('nieznana', 'неизвестен', 'unknown')], ['g', L('grupa', 'группа', 'group')]])}</div></div>
    ${tags.length ? `<div class="asfrow"><span>${L('Tagi', 'Теги', 'Tags')}</span><div class="bl-chips">${tags.map(t => chip('tags', t.id, esc(t.name), o.tags.includes(t.id), ` style="--tc:${TAG_C[t.color] || TAG_C[0]}"`).replace('class="bl-chip phrase"', 'class="bl-chip phrase tagopt"')).join('')}</div></div>` : ''}
    <div class="asfrow"><span>${L('Stan ogólny (ostatnia ocena)', 'Общее состояние (последняя оценка)', 'General condition (latest)')}</span><div class="bl-chips">${multi('cond', scChoices('general').map((c, i) => [String(i), `<i class="asdot" style="background:${SC_COLORS[c.color]}"></i>${esc(c.label)}`]).concat([['-1', L('brak oceny', 'нет оценки', 'not assessed')]]))}</div></div>
    ${typeof CRS === 'function' ? `<div class="asfrow"><span>${L('Przebieg', 'Течение', 'Course')}</span><div class="bl-chips">${multi('crs', CRS().map(x => [x.k, `<i class="asdot" style="background:${x.c}"></i>${esc(x.s)}`]).concat([['none', L('bez oznaczenia', 'без отметки', 'no mark')]]))}</div></div>` : ''}
    <div class="asfrow"><span>${L('Teraz', 'Сейчас', 'Now')}</span><div class="bl-chips">${chip('rx', '1', L('W leczeniu', 'На лечении', 'Under treatment'), o.rx)}${chip('watch', '1', L('Pod obserwacją', 'На наблюдении', 'Under observation'), o.watch)}</div></div>
    ${nf ? `<button type="button" class="asreset" data-asreset="1">${L('Wyczyść filtry', 'Сбросить фильтры', 'Clear filters')}</button>` : ''}
  </div>`;
  const rows = res.slice(0, o.lim).map(r => { const v = asVal(r);
    return `<div class="asitem">${animalRows([r.a], pick)}${r.hit || v ? `<div class="asx">${r.hit ? `<span class="ashit"><b>${esc(r.hit[0])}:</b> ${r.hit[1]}</span>` : ''}${v ? `<em>${esc(v)}</em>` : ''}</div>` : ''}</div>`; }).join('');
  const sel = pick ? st.multi.size : 0;
  return `<div class="asscr" role="dialog" aria-label="${L('Wyszukiwanie zaawansowane', 'Расширенный поиск', 'Advanced search')}">
  <div class="ashead"><button class="bl-x" data-asclose="1" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('back', 20)}</button><h2>${L('Wyszukiwanie zaawansowane', 'Расширенный поиск', 'Advanced search')}</h2></div>
  <div class="asbody">
    <label class="bl-search">${ic('search', 18)}<input id="asq" type="search" value="${esc(o.q)}" placeholder="${L('Szukaj we wszystkim: karta, notatki, wpisy, tagi…', 'Искать везде: карточка, заметки, записи, теги…', 'Search everything: card, notes, records, tags…')}" autocomplete="off"></label>
    <div class="astools"><label class="assort"><span>${L('Sortuj', 'Сортировка', 'Sort')}</span><select data-assort="1">${sorts.map(([k, t]) => `<option value="${k}" ${o.sort === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
      <button type="button" class="asdir" data-asdir="1" aria-label="${L('Kierunek', 'Направление', 'Direction')}">${o.dir > 0 ? '↑' : '↓'}</button>
      <button type="button" class="asfbtn${nf ? ' on' : ''}" data-asfold="1" aria-expanded="${o.open}">${ic('list', 16)}${L('Filtry', 'Фильтры', 'Filters')}${nf ? ` <b>${nf}</b>` : ''}</button></div>
    ${o.open ? filters : ''}
    <div class="ascount">${L('Znaleziono', 'Найдено', 'Found')}: <b>${res.length}</b></div>
    <div class="asres">${rows || `<p class="empty">${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p>`}${res.length > o.lim ? `<button type="button" class="bl-btn wide" data-asmore="1">${L('Pokaż więcej', 'Показать ещё', 'Show more')} (${res.length - o.lim})</button>` : ''}</div>
  </div>
  ${pick ? `<div class="asfoot"><span>${L('Wybrano', 'Выбрано', 'Selected')}: <b>${sel}</b></span><button class="bl-btn solid" data-asclose="1">${L('Gotowe', 'Готово', 'Done')}</button></div>` : ''}
  </div>`;
}
// the ⤢ button in the quick search fields
const asBtn = from => `<button type="button" class="asopen" data-asopen="${from}" aria-label="${L('Wyszukiwanie zaawansowane', 'Расширенный поиск', 'Advanced search')}" title="${L('Wyszukiwanie zaawansowane', 'Расширенный поиск', 'Advanced search')}">${ic('expand', 16, 2.4)}</button>`;
const _listScreenAs = listScreen;
listScreen = function (kind) {
  const h = _listScreenAs(kind); if (kind !== 'animals') return h;
  const i = h.indexOf('</label>', h.indexOf('id="lq"')); return i < 0 ? h : h.slice(0, i) + asBtn('list') + h.slice(i);
};
const _stepWhoAs = stepWho;
stepWho = function () {
  const h = _stepWhoAs(); const i = h.indexOf('</label>', h.indexOf('id="wq"')); return i < 0 ? h : h.slice(0, i) + asBtn('pick') + h.slice(i);
};
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () {
    const ae = document.activeElement, inQ = ae && ae.id === 'asq', caret = inQ ? [ae.selectionStart, ae.selectionEnd] : null;
    const sc = document.querySelector('.asbody'), y = sc ? sc.scrollTop : 0;
    _r(); if (!st.asr) return;
    const host = document.querySelector('#app > .app') || document.body; host.insertAdjacentHTML('beforeend', asScreen());
    const b = document.querySelector('.asbody'); if (b) b.scrollTop = st.asrTop ? 0 : y; st.asrTop = 0;
    if (inQ) { const q = document.getElementById('asq'); if (q) { q.focus({preventScroll: true}); try { q.setSelectionRange(caret[0], caret[1]); } catch (_) {} } }
  };
  const _g = go; go = function (o) { if (o && o.scr) st.asr = null; return _g(o); };
});
let asT = 0;
document.addEventListener('input', e => { if (e.target.id !== 'asq' || !st.asr) return; st.asr.q = e.target.value; st.asr.lim = 150; clearTimeout(asT); asT = setTimeout(() => { st.asrTop = 1; render(); }, 200); });
document.addEventListener('change', e => { const s = e.target.closest && e.target.closest('[data-assort]'); if (!s || !st.asr) return; st.asr.sort = s.value; st.asr.dir = (AS_SORT().find(x => x[0] === s.value) || [0, 0, 1])[2]; st.asrTop = 1; render(); });
document.addEventListener('click', e => {
  const inAs = e.target.closest('.asscr');
  if (inAs && e.target.closest('[data-ani]')) { st.asr = null; return; } // the card opens (main.js)
  const b = e.target.closest('[data-asopen],[data-asclose],[data-asf],[data-asdir],[data-asfold],[data-asreset],[data-asmore]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation(); const d = b.dataset;
  if (d.asopen) { st.asr = asNew(d.asopen, d.asopen === 'pick' ? st.wq : st.lq); st.asrTop = 1; render(); const q = document.getElementById('asq'); if (q && matchMedia('(pointer:fine)').matches) q.focus(); return; }
  if (d.asclose) { st.asr = null; return render(); }
  const o = st.asr; if (!o) return;
  if (d.asfold) o.open = !o.open;
  else if (d.asdir) o.dir = -o.dir;
  else if (d.asmore) o.lim += 150;
  else if (d.asreset) Object.assign(o, {status: 'active', dep: '', sex: [], tags: [], cond: [], crs: [], rx: false, watch: false});
  else if (d.asf) {
    const k = d.asf, v = d.v;
    if (k === 'status' || k === 'dep') o[k] = v;
    else if (k === 'rx' || k === 'watch') o[k] = !o[k];
    else { const s = o[k], i = s.indexOf(v); i < 0 ? s.push(v) : s.splice(i, 1); }
    st.asrTop = 1;
  }
  render();
}, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && st.asr) { st.asr = null; render(); } });
document.head.insertAdjacentHTML('beforeend', `<style>
.bl-search:has(.asopen){padding-right:5px}
.asopen{flex:none;display:grid;place-items:center;width:34px;height:34px;margin-left:4px;border:0;border-radius:10px;background:var(--soft);color:var(--ink);cursor:pointer}
.asscr{position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;background:var(--bg);color:var(--ink)}
.ashead{display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top)) 14px 8px}.ashead h2{margin:0;font:800 19px/1.2 var(--font-display)}
.asbody{flex:1;overflow:auto;padding:4px 14px 24px;display:flex;flex-direction:column;gap:10px;width:100%;max-width:880px;margin:0 auto;box-sizing:border-box}
.astools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.assort{flex:1;min-width:200px;display:flex;align-items:center;gap:8px;min-height:42px;padding:0 6px 0 12px;border:1px solid var(--line);border-radius:12px;background:var(--card)}
.assort span{font:700 12px/1 var(--font-text);color:var(--muted);white-space:nowrap}.assort select{flex:1;min-width:0;min-height:40px;border:0;background:none;color:var(--ink);font:600 14px var(--font-text)}
.asdir{width:42px;height:42px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font:800 18px/1 var(--font-text);cursor:pointer}
.asfbtn{display:inline-flex;align-items:center;gap:6px;min-height:42px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--ink);font:700 13.5px var(--font-text);cursor:pointer}
.asfbtn.on{border-color:var(--accent)}.asfbtn b{display:inline-grid;place-items:center;min-width:20px;height:20px;border-radius:10px;background:var(--accent);color:var(--card);font-size:11.5px}
.asfilters{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:16px;background:var(--card)}
.asfrow{display:flex;flex-direction:column;gap:6px}.asfrow>span{font:800 11px/1 var(--font-text);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.asdot{display:inline-block;width:9px;height:9px;margin-right:6px;border-radius:50%;vertical-align:middle}
.asreset{align-self:flex-start;border:0;background:none;color:var(--accent);font:700 13px var(--font-text);cursor:pointer;padding:4px 0}
.ascount{font:600 13px var(--font-text);color:var(--muted)}
.asres{display:flex;flex-direction:column;gap:6px}
.asitem{border-radius:14px;background:var(--card);overflow:hidden}.asitem .wrow{border:0}
.asx{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 10px;padding:0 12px 10px 64px;font:500 12.5px/1.35 var(--font-text);color:var(--ink-2)}
.asx mark{background:color-mix(in srgb,var(--accent) 28%,transparent);color:inherit;border-radius:3px;padding:0 1px}.ashit b{color:var(--muted);font-weight:700}
.asx em{font-style:normal;font-weight:700;color:var(--accent);white-space:nowrap}
.asfoot{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 14px calc(10px + env(safe-area-inset-bottom));border-top:1px solid var(--line);background:var(--card)}
.asfoot .bl-btn{width:auto;min-height:46px;margin:0;padding:0 22px}
</style>`);
