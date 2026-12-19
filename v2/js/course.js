// course.js — «Przebieg» (Angelika's proposal, owner's go 19.12.2026): animals whose condition keeps getting worse despite treatment
// need a clear mark in the card and a clear record of how the condition changed, as grounds for a decision (even euthanasia).
// 1) «Przebieg» at the top of the open «Stan zwierzęcia» fold (ids.js stBlock): the current mark in one line, or «Oznacz przebieg»;
//    «Oznacz przebieg» / «Zmień» unfolds the tiles (st.crsOpen): Stabilny · Poprawa · Długotrwałe pogorszenie ·
//    Brak poprawy mimo leczenia · Obserwacja — decyzja o dalszym postępowaniu. Choosing one asks «Dlaczego?» and saves a journal record
//    (obs, f.k 'course', f.c = the key, note = the reason; f.c '' — the mark taken off), so who / when / why stays in the history.
//    The current mark shows in the folded line of the fold and, for the three alarming ones, in the animals list.
// 2) A hint, never automatic: the mean level of the assessments got worse over the last 14 days (≥ 0.15 of the scale) while the animal is
//    being treated (or was in those 14 days) and no alarming mark is set → «Stan się pogarsza mimo leczenia — oznaczyć?» (opens the
//    «Brak poprawy mimo leczenia» form with the facts filled in as the reason).
// 3) «Podsumowanie do decyzji»: from the condition chart sheet (charts.js kind 's') — one document (report.js preview → PDF) for the
//    chosen period: the animal, current state and mark, the marks with reasons, the condition chart + assessments, weight, treatment,
//    health events and observations.
BirdLog.icons.alert = BirdLog.icons.alert || '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4"/><path d="M12 17h.01"/>';
KINDS.course = ['obs', 'list', () => L('Przebieg', 'Течение', 'Course')];
const CRS = () => [
  {k: 'stable', n: L('Stabilny', 'Стабильно', 'Stable'), s: L('Stabilny', 'Стабильно', 'Stable'), c: '#39ad80'},
  {k: 'better', n: L('Poprawa', 'Улучшение', 'Improving'), s: L('Poprawa', 'Улучшение', 'Improving'), c: '#2f7fb5'},
  {k: 'worse', n: L('Długotrwałe pogorszenie', 'Длительное ухудшение', 'Long-term deterioration'), s: L('Pogorszenie', 'Ухудшение', 'Deteriorating'), c: '#df6064', alert: 1},
  {k: 'noeffect', n: L('Brak poprawy mimo leczenia', 'Нет улучшения несмотря на лечение', 'No improvement despite treatment'), s: L('Brak poprawy', 'Нет улучшения', 'No improvement'), c: '#e07a2e', alert: 1},
  {k: 'decide', n: L('Obserwacja — decyzja o dalszym postępowaniu', 'Наблюдение — решение о дальнейших действиях', 'Observation — decision on next steps'), s: L('Do decyzji', 'К решению', 'For decision'), c: '#8a3fb0', alert: 1}];
const crsBy = k => CRS().find(x => x.k === k);
const crsHist = a => D.rec.filter(r => r.k === 'course' && key(r.bird) === key(a.name)).sort((x, y) => x.at - y.at);
const crsNow = a => { const h = crsHist(a), r = h[h.length - 1]; return r && crsBy(r.f.c) ? r : null; };
const _recTitleCrs = recTitle;
recTitle = function (r) {
  if (r.k !== 'course') return _recTitleCrs(r);
  const x = crsBy(r.f.c); return kName('course') + ': ' + (x ? x.n : L('oznaczenie zdjęte', 'отметка снята', 'mark removed'));
};
// the hint: worse over 14 days while treated
function crsHint(a) {
  const cur = crsNow(a); if (cur && crsBy(cur.f.c).alert) return null;
  const from = Date.now() - 14 * DAY, recs = stScores(a).filter(r => r.at >= from); if (recs.length < 2) return null;
  const l0 = stLevel(recs[0]), l1 = stLevel(recs[recs.length - 1]); if (l0 == null || l1 == null || l1 - l0 < 0.15) return null;
  const tr = D.rec.filter(r => key(r.bird) === key(a.name) && (r.k === 'tstart' || r.k === 'tdose') && r.at >= from - 30 * DAY);
  const active = activeTreatments().filter(x => key(x.r.bird) === key(a.name));
  if (!active.length && !tr.some(r => r.at >= from)) return null;
  const drugs = [...new Set(active.map(x => x.r.f.drug).concat(tr.map(r => r.f.drug)).filter(Boolean))];
  const pct = v => Math.round(v * 100);
  return {why: L(`Od ${fDay(recs[0].at)} do ${fDay(recs[recs.length - 1].at)} średni poziom ocen pogorszył się (${pct(l0)}% → ${pct(l1)}% skali, 0% = norma)`, `С ${fDay(recs[0].at)} по ${fDay(recs[recs.length - 1].at)} средний уровень оценок ухудшился (${pct(l0)}% → ${pct(l1)}% шкалы, 0% = норма)`, `From ${fDay(recs[0].at)} to ${fDay(recs[recs.length - 1].at)} the mean assessment level got worse (${pct(l0)}% → ${pct(l1)}% of the scale, 0% = normal)`)
    + (drugs.length ? L(' mimo leczenia: ', ' несмотря на лечение: ', ' despite treatment: ') + drugs.join(', ') : '') + '.'};
}
function crsBox(a) {
  const cur = crsNow(a), edit = canWrite() && a.status !== 'out', f = st.crs && st.crs.a === a.id ? st.crs : null;
  if (!edit && !cur) return '';
  const tiles = CRS().filter(x => edit || (cur && cur.f.c === x.k)).map(x => `<button type="button" class="crst${cur && cur.f.c === x.k ? ' on' : ''}${f && f.k === x.k ? ' pick' : ''}" style="--c:${x.c}" ${edit ? `data-crs="${x.k}"` : 'disabled'} aria-pressed="${!!(cur && cur.f.c === x.k)}"><i></i><span>${x.n}</span></button>`).join('');
  const since = cur ? `<small class="crssince">${L('od', 'с', 'since')} ${esc(fDay(cur.at))} · ${esc(nameOf(cur.by))}${cur.note ? ' — ' + esc(cur.note) : ''}</small>` : '';
  const hint = edit && !f ? crsHint(a) : null;
  const hintH = hint ? `<div class="crshint">${ic('alert', 16)}<span>${L('Stan się pogarsza mimo leczenia — oznaczyć?', 'Состояние ухудшается несмотря на лечение — отметить?', 'Condition worsening despite treatment — mark it?')}<small>${esc(hint.why)}</small></span><button type="button" class="bl-btn" data-crs="noeffect" data-crswhy="${esc(hint.why)}">${L('Oznacz', 'Отметить', 'Mark')}</button></div>` : '';
  const panel = f ? `<div class="crspanel" style="--c:${(crsBy(f.k) || {}).c || 'var(--muted)'}"><b>${esc((crsBy(f.k) || {}).n || '')}</b>
    <label class="bl-field"><span>${L('Dlaczego? (uzasadnienie)', 'Почему? (обоснование)', 'Why? (grounds)')}</span><div class="bl-text"><textarea id="crsnote" rows="3" maxlength="1000" placeholder="${L('np. mimo 10 dni leczenia nie je samodzielnie, waga spada', 'напр. после 10 дней лечения не ест сам, вес падает', 'e.g. after 10 days of treatment still not eating, weight falling')}">${esc(f.note || '')}</textarea>${micBtn('crsnote')}</div></label>
    <p class="err" role="alert">${esc(f.err || '')}</p>
    <div class="crsacts">${cur && cur.f.c === f.k ? `<button type="button" class="bl-btn" data-crsclear="1">${L('Zdejmij oznaczenie', 'Снять отметку', 'Remove the mark')}</button>` : ''}<button type="button" class="bl-btn" data-crscancel="1">${L('Anuluj', 'Отменить', 'Cancel')}</button><button type="button" class="bl-btn solid" data-crssave="1" ${f.busy ? 'disabled' : ''}>${L('Zapisz', 'Сохранить', 'Save')}</button></div></div>` : '';
  // the tiles hide behind «Oznacz przebieg» / «Zmień» (owner 19.12.2026); the current mark is one line; the hint stays visible
  const open = edit && (st.crsOpen === a.id || !!f);
  const curRow = cur ? `<div class="crscur" style="--c:${crsBy(cur.f.c).c}"><i></i><span><b>${esc(crsBy(cur.f.c).n)}</b>${since}</span>${edit && !open ? `<button type="button" class="bl-btn" data-crsopen="1">${L('Zmień', 'Изменить', 'Change')}</button>` : ''}</div>` : '';
  if (!open) return `<div class="crsbox">${curRow || (edit ? `<button type="button" class="crsadd" data-crsopen="1">${ic('plus', 16, 2.6)}${L('Oznacz przebieg', 'Отметить течение', 'Mark the course')}</button>` : '')}${hintH}</div>`;
  return `<div class="crsbox"><div class="crshead"><span>${L('Przebieg', 'Течение', 'Course')}</span><button type="button" class="crsclose" data-crsopen="0" aria-label="${L('Zwiń', 'Свернуть', 'Collapse')}">${ic('x', 16, 2.4)}</button></div><div class="crstiles">${tiles}</div>${hintH}${panel}</div>`;
}
const _stBlockCrs = stBlock;
stBlock = function (a) {
  const h = _stBlockCrs(a), cur = crsNow(a), x = cur && crsBy(cur.f.c);
  if (h.includes('class="wcbox stbox"')) return h.replace('<div class="wcbox stbox">', '<div class="wcbox stbox">' + crsBox(a));
  // folded: the mark under the state line
  return x ? h.replace(/(<small class="stline">[\s\S]*?<\/small>)/, `$1<small class="stcrs" style="--c:${x.c}"><i></i>${esc(x.n)}</small>`) : h;
};
// the list: alarming marks under the name
const _animalRowsCrs = animalRows;
animalRows = function (list, checks) {
  let h = _animalRowsCrs(list, checks);
  for (const a of list) {
    const r = crsNow(a), x = r && crsBy(r.f.c); if (!x || !x.alert) continue;
    const t = `data-ani="${a.id}"`, i = h.indexOf(t); if (i < 0) continue;
    const b = h.indexOf('</b>', i); if (b < 0) continue;
    h = h.slice(0, b) + ` <em class="crsb" style="--c:${x.c}">${esc(x.s)}</em>` + h.slice(b);
  }
  return h;
};
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-crs],[data-crssave],[data-crscancel],[data-crsclear],[data-crsdoc],[data-crsopen]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation(); const d = b.dataset;
  if (d.crsdoc) { const [id, x0, x1] = d.crsdoc.split('|'); st.chart = null; return repOpen(crsDoc, {a: id, x0: +x0, x1: +x1}); }
  const a = anById(st.ani); if (!a) return;
  if (d.crsopen) { st.crsOpen = d.crsopen === '1' ? a.id : null; if (d.crsopen === '0') st.crs = null; return render(); }
  const keepNote = () => { const t = document.getElementById('crsnote'); if (t && st.crs) st.crs.note = t.value; };
  if (d.crs) { keepNote(); st.crs = st.crs && st.crs.k === d.crs && !d.crswhy ? null : {a: a.id, k: d.crs, note: d.crswhy || (st.crs && st.crs.a === a.id ? st.crs.note : '') || ''}; return render(); }
  if (d.crscancel) { st.crs = null; st.crsOpen = null; return render(); }
  const f = st.crs; if (!f || f.busy) return; keepNote();
  const note = String(f.note || '').trim(), clear = !!d.crsclear;
  if (!clear && !note) { f.err = L('Napisz krótko, dlaczego', 'Напиши коротко, почему', 'Say briefly why'); return render(); }
  f.busy = 1; render();
  try { const r = await addRecord('course', a.name, a.species_id, {c: clear ? '' : f.k}, clear ? note : note, Date.now(), undefined, a.department); st.crs = null; st.crsOpen = null; toast(L('Zapisano', 'Записано', 'Saved'), {recs: [r.id]}); }
  catch (x) { f.busy = 0; f.err = errText(x); }
  render();
}, true);
addEventListener('DOMContentLoaded', () => { const _g = go; go = function (o) { if (o && o.scr) { st.crs = null; st.crsOpen = null; } return _g(o); }; });
// the condition chart: marks as dashed lines, rows in the table, the summary button
const _stSvgCrs = stSvg;
stSvg = function (a, pts, x0, x1, o) {
  let h = _stSvgCrs(a, pts, x0, x1, o); if (!pts.length) return h;
  const l = 20, W = CW, H = CHH, t = CP.t, b = CP.b, xs = Math.max(x1 - x0, 1), X = at => l + (at - x0) / xs * (W - l - CP.r);
  const marks = crsHist(a).filter(r => r.at >= x0 && r.at <= x1).map(r => { const x = crsBy(r.f.c), c = x ? x.c : '#8d9996', px = X(r.at).toFixed(1);
    return `<line x1="${px}" x2="${px}" y1="${t}" y2="${H - b}" stroke="${c}" stroke-width="1.6" stroke-dasharray="4 3"/><path d="M${px} ${t - 2} l7 -4 l-7 -4 Z" fill="${c}"><title>${esc(recTitle(r))}${r.note ? ' — ' + esc(r.note) : ''}</title></path>`; }).join('');
  return marks ? h.replace('<line class="chx"', marks + '<line class="chx"') : h;
};
const _rowsS = CH_SRC.s.rows, _tilesS = CH_SRC.s.tiles;
CH_SRC.s.rows = (a, pts, all) => {
  const h = _rowsS(a, pts, all), x0 = pts.length ? pts[0].at : 0, c = st.chart;
  const [r0, r1] = c ? chRange(c, all) : [x0, Date.now()];
  const marks = crsHist(a).filter(r => r.at >= r0 && r.at <= r1);
  if (!marks.length) return h;
  // merge by time: the assessment rows carry data-rec; marks go before the first assessment row older than them
  const rows = h.split(/(?=<button class="chrow strow")/), out = [], ms = marks.slice().reverse();
  const mrow = r => { const x = crsBy(r.f.c); return `<button class="chrow strow crsrow" data-rec="${esc(r.id)}" style="--c:${x ? x.c : '#8d9996'}"><span><b>${esc(fDay(r.at))}</b><small>${esc(fTime(r.at))}</small></span><span class="stsum"><i class="flag"></i><span><b>${esc(recTitle(r))}</b>${r.note ? `<small>${esc(r.note)}</small>` : ''}<small>${esc(nameOf(r.by))}</small></span></span></button>`; };
  for (const part of rows) {
    const m = part.match(/data-rec="([^"]+)"/), rec = m && D.rec.find(x => x.id === m[1]);
    while (ms.length && rec && rec.k === 'score' && ms[0].at >= rec.at) out.push(mrow(ms.shift()));
    out.push(part);
  }
  return out.join('') + ms.map(mrow).join('');
};
CH_SRC.s.tiles = (a, pts, all) => {
  const [x0, x1] = chRange(st.chart, all), cur = crsNow(a), x = cur && crsBy(cur.f.c);
  return _tilesS(a, pts, all) + (x ? `<div class="crsnow" style="--c:${x.c}"><i></i><span><b>${esc(x.n)}</b><small>${L('od', 'с', 'since')} ${esc(fDay(cur.at))} · ${esc(nameOf(cur.by))}</small></span></div>` : '')
    + `<button type="button" class="bl-btn crsdocb" data-crsdoc="${esc(a.id)}|${x0}|${x1}">${ic('pdf', 17)}${L('Podsumowanie do decyzji', 'Сводка для решения', 'Summary for a decision')}<small>${esc(fDay(x0))} – ${esc(fDay(x1))}</small></button>`;
};
// the document
async function crsDoc(o) {
  const a = anById(o.a), s = spBy(a.species_id), x0 = o.x0, x1 = o.x1, inR = r => r.at >= x0 && r.at <= x1;
  const recs = recsOf(a).filter(inR).sort((p, q) => p.at - q.at), cur = crsNow(a), cx = cur && crsBy(cur.f.c);
  const facts = [[L('Gatunek', 'Вид', 'Species'), [s ? spName(s) : '', s && s.latin ? s.latin : ''].filter(Boolean).join(' · ')], [L('Karta', 'Карточка', 'Card'), a.name],
    ['Nr ZIMS', a.zims || '—'], ['Nr KW', a.kw || '—'], [L('Płeć', 'Пол', 'Sex'), a.grp ? L('grupa', 'группа', 'group') : ({m: L('samiec', 'самец', 'male'), f: L('samica', 'самка', 'female')})[a.sex] || L('nieznana', 'неизвестен', 'unknown')],
    [L('Woliera', 'Вольер', 'Enclosure'), plPathName(anEncl(a)) || '—'], [L('Przybył', 'Поступил', 'Arrived'), a.arrived ? fDateY(new Date(a.arrived).getTime()) : '—'],
    [L('Stan zwierzęcia', 'Состояние животного', 'Animal condition'), (a.state || '—') + (a.state_at ? ' (' + fDateY(new Date(a.state_at).getTime()) + ')' : '')],
    [L('Przebieg', 'Течение', 'Course'), cx ? `${cx.n} — ${L('od', 'с', 'since')} ${fDateY(cur.at)}, ${nameOf(cur.by)}` : '—']];
  const marks = crsHist(a).filter(inR);
  const scores = stScores(a).filter(inR);
  chDim(); const keep = [CW, CHH]; CW = 640; CHH = 240;
  let svg = ''; try { svg = scores.length ? stSvg(a, scores.map(r => ({at: r.at, r})), x0, x1, {}) : ''; } finally { [CW, CHH] = keep; }
  svg = svg.replace(/<div class="chtip[^>]*><\/div>/, '').replace(' data-chsvg="1"', '');
  const wp = wcPoints(a).filter(p => p.at >= x0 && p.at <= x1), big = wp.length && Math.max(...wp.map(p => p.g)) >= 2000;
  const tx = recs.filter(r => r.k === 'tstart' || r.k === 'tend'), doses = recs.filter(r => r.k === 'tdose');
  const perDrug = new Map(); for (const r of doses) { const k = r.f.drug || '—'; perDrug.set(k, (perDrug.get(k) || 0) + 1); }
  const events = recs.filter(r => ['health', 'obs'].includes(kGroup(r.k)) && !['score', 'tdose', 'course', 'tstart', 'tend'].includes(r.k));
  let day = '', evh = ''; for (const r of events) { const k = dayKey(r.at); if (k !== day) { day = k; evh += `<h3 class="rpday">${esc(repDateL(r.at))}</h3>`; } evh += repRec(r, false); }
  const period = `${fDateY(x0)} – ${fDateY(x1)}`;
  const html = `<div class="rphead"><div><p class="rpkind">${L('Podsumowanie stanu do decyzji', 'Сводка состояния для решения', 'Condition summary for a decision')} · ${esc(period)}</p><h1>${esc(s ? spName(s) : a.name)}</h1><p class="rpsum"><b>${esc(suffix(a) || a.name)}</b>${visibleDepartments().length > 1 ? ' · ' + esc(departmentName(a.department)) : ''}</p></div></div>
  <table class="rptab">${repRows(facts)}</table>
  <h2>${L('Przebieg — oznaczenia', 'Течение — отметки', 'Course — marks')}</h2>
  ${marks.length ? `<table class="rptab crstab"><tr><th>${L('Data', 'Дата', 'Date')}</th><th>${L('Oznaczenie', 'Отметка', 'Mark')}</th><th>${L('Uzasadnienie', 'Обоснование', 'Grounds')}</th><th>${L('Kto', 'Кто', 'Who')}</th></tr>${marks.map(r => `<tr><td>${esc(fDateY(r.at))}</td><td><b style="color:${(crsBy(r.f.c) || {}).c || '#666'}">${esc((crsBy(r.f.c) || {}).n || L('zdjęte', 'снята', 'removed'))}</b></td><td>${esc(r.note || '')}</td><td>${esc(nameOf(r.by))}</td></tr>`).join('')}</table>` : `<p class="rpmuted">${L('Brak oznaczeń w tym okresie', 'Отметок за период нет', 'No marks in this period')}</p>`}
  <h2>${L('Stan — oceny', 'Состояние — оценки', 'Condition — assessments')} (${scores.length})</h2>
  ${scores.length ? `<div class="crssvg">${svg}</div><table class="rptab">${scores.slice().reverse().map(r => `<tr><th>${esc(fDateY(r.at))} ${esc(fTime(r.at))}</th><td>${esc(scSummary(r.f))}${r.note ? ' — ' + esc(r.note) : ''} <span class="rpmuted">· ${esc(nameOf(r.by))}</span></td></tr>`).join('')}</table>` : `<p class="rpmuted">${L('Brak ocen w tym okresie', 'Оценок за период нет', 'No assessments in this period')}</p>`}
  <h2>${L('Masa', 'Масса', 'Weight')}</h2>
  ${wp.length ? `${wp.length > 1 ? `<div class="crssvg">${wcSvg(wp, big, x0, x1)}</div>` : ''}<table class="rptab">${repRows([[L('Pierwsze ważenie', 'Первое взвешивание', 'First weighing'), `${wcFmtW(wp[0].g, big)} (${fDateY(wp[0].at)})`], [L('Ostatnie ważenie', 'Последнее взвешивание', 'Last weighing'), `${wcFmtW(wp[wp.length - 1].g, big)} (${fDateY(wp[wp.length - 1].at)})`], [L('Zmiana', 'Изменение', 'Change'), wp.length > 1 ? wcFmtD(wp[wp.length - 1].g - wp[0].g, big) : '—'], [L('Ważeń', 'Взвешиваний', 'Weighings'), String(wp.length)]])}</table>` : `<p class="rpmuted">${L('Brak ważeń w tym okresie', 'Взвешиваний за период нет', 'No weighings in this period')}</p>`}
  <h2>${L('Leczenie', 'Лечение', 'Treatment')}</h2>
  ${tx.length || doses.length ? `<table class="rptab">${repRows(tx.map(r => [fDateY(r.at), recTitle(r) + (r.f.days ? ` · ${r.f.days} ${L('dni', 'дн.', 'days')}` : '') + (r.note ? ' — ' + r.note : '')]).concat([...perDrug].map(([k, n]) => [L('Podania', 'Подачи', 'Doses given'), `${k}: ${n}×`])))}</table>` : `<p class="rpmuted">${L('Brak leczenia w tym okresie', 'Лечения за период не было', 'No treatment in this period')}</p>`}
  <h2>${L('Zdarzenia zdrowotne i obserwacje', 'События здоровья и наблюдения', 'Health events and observations')} (${events.length})</h2>
  ${evh || `<p class="rpmuted">${L('Brak wpisów', 'Записей нет', 'No records')}</p>`}${repFoot()}`;
  return {title: `${L('Podsumowanie do decyzji', 'Сводка для решения', 'Summary for a decision')} — ${s ? spName(s) : ''} ${suffix(a) || a.name}`.replace(/\s+/g, ' ').trim(), html};
}
document.head.insertAdjacentHTML('beforeend', `<style>
.crsbox{display:flex;flex-direction:column;gap:8px;margin:0 0 12px;padding:0 0 12px;border-bottom:1px solid var(--line)}
.crshead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 2px}.crsclose{display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:50%;background:var(--soft);color:var(--ink);cursor:pointer}
.crsadd{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:42px;border:1.5px dashed var(--line);border-radius:12px;background:none;color:var(--ink-2);font:700 13.5px/1.2 var(--font-text);cursor:pointer}
.crscur{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:color-mix(in srgb,var(--c) 10%,var(--card))}.crscur>i{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c)}
.crscur>span{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}.crscur b{font:800 14px/1.25 var(--font-text);color:var(--c)}.crscur .bl-btn{flex:none;width:auto;min-height:36px;margin:0;padding:0 12px;font-size:13px}.crshead>span{font:800 11.5px/1 var(--font-text);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
.crssince{font:500 12px/1.3 var(--font-text);color:var(--muted)}
.crstiles{display:flex;flex-wrap:wrap;gap:6px}
.crst{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:6px 12px;border:1.5px solid color-mix(in srgb,var(--c) 40%,var(--line));border-radius:12px;background:var(--card);color:var(--ink);font:700 13px/1.2 var(--font-text);text-align:left;cursor:pointer}
.crst i{flex:none;width:10px;height:10px;border-radius:50%;background:var(--c)}
.crst.on{background:var(--c);border-color:var(--c);color:#fff}.crst.on i{background:#fff}
.crst.pick{box-shadow:0 0 0 3px color-mix(in srgb,var(--c) 30%,transparent)}
.crst:disabled{cursor:default;opacity:1}
.crshint{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--health-soft);color:var(--health)}
.crshint>span{flex:1;display:flex;flex-direction:column;gap:3px;font:700 13.5px/1.3 var(--font-text)}.crshint small{font:500 12px/1.3 var(--font-text);color:var(--ink-2)}
.crshint .bl-btn{flex:none;width:auto;min-height:38px;margin:0;padding:0 14px}
.crspanel{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;border:1.5px solid var(--c);background:color-mix(in srgb,var(--c) 7%,var(--card))}
.crspanel>b{font:800 14px/1.2 var(--font-text);color:var(--c)}.crspanel .bl-field{margin:0}.crspanel .err:empty{display:none}
.crsacts{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}.crsacts .bl-btn{width:auto;min-height:42px;margin:0;padding:0 14px}
.stsec .stcrs{display:flex;align-items:center;gap:6px;font:700 12px/1.2 var(--font-text);letter-spacing:0;text-transform:none;color:var(--c)}.stsec .stcrs i{width:9px;height:9px;border-radius:50%;background:var(--c)}
.crsb{display:inline-block;margin-left:4px;padding:2px 7px;border-radius:999px;background:var(--c);color:#fff;font:700 10.5px/1.3 var(--font-text);font-style:normal;vertical-align:middle;white-space:nowrap}
.crsnow{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:14px;background:color-mix(in srgb,var(--c) 12%,var(--bg))}.crsnow i{flex:none;width:12px;height:12px;border-radius:50%;background:var(--c)}
.crsnow span{display:flex;flex-direction:column;gap:2px}.crsnow b{font:800 14px/1.2 var(--font-text);color:var(--c)}.crsnow small{font:500 12px/1.2 var(--font-text);color:var(--muted)}
.crsdocb{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4px 8px;width:100%;margin:0;min-height:46px}.crsdocb small{width:100%;text-align:center;font:500 11.5px/1 var(--font-text);opacity:.75}
.crsrow .stsum>span{display:flex;flex-direction:column;gap:2px}.crsrow .stsum b{color:var(--c)}.crsrow .stsum small{font:500 12px/1.3 var(--font-text);color:var(--muted)}
.crsrow .stsum i.flag{flex:none;width:10px;height:10px;margin-top:4px;border-radius:2px;background:var(--c)}
.crssvg{margin:6px 0 10px}.crssvg svg{width:100%;height:auto}.crssvg .stcap{font-size:11px}
.crstab td,.crstab th{vertical-align:top}
</style>`);
