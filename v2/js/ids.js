// ids.js — Nr ZIMS, Nr KW and «Stan zwierzęcia» as real fields of every animal (owner's request 19.12.2026, after Maciek's report:
// a new animal had nowhere to put them, so the inventory report showed them empty). Columns collection.zims / kw / state / state_at /
// state_rec (migration 20261219_animal_ids). The edit form (forms.js animalEdit) and the card (views.js) follow the report's order.
//   • «Przybycie»: every animal of the arrival gets «Nr ZIMS» + «Nr KW» and «Stan zwierzęcia» (a group — one set);
//   • «Stan» follows the animal's latest «Ocena»: saving (or editing) an assessment with scales writes its description
//     («Stan ogólny: Je i porusza się jak zwykle · Apetyt…: Ponad 75%», in Polish, answers «nie udało się ocenić» left out)
//     into collection.state with state_at = the assessment time and state_rec = its record; an older assessment never
//     overwrites a newer state (typed by hand or assessed); the card's «Stan» opens the condition chart (below);
//   • the animals list shows «ZIMS … · KW …» under the name and the search finds animals by these numbers.
const ID_FIELDS = i => `<div class="idrow">${inpt('fv.z' + i, F().fv['z' + i], L('Nr ZIMS', 'Nr ZIMS', 'ZIMS No.'), 'maxlength="60" style="min-height:40px;font-size:14px"')}${inpt('fv.k' + i, F().fv['k' + i], L('Nr KW', 'Nr KW', 'KW No.'), 'maxlength="60" style="min-height:40px;font-size:14px"')}</div>`
  + inpt('fv.st' + i, F().fv['st' + i], L('Stan zwierzęcia (opcjonalnie)', 'Состояние животного (необязательно)', 'Animal condition (optional)'), 'maxlength="500" style="min-height:40px;font-size:14px"');
const _arriveFormId = arriveForm;
arriveForm = function () {
  let h = _arriveFormId(); const f = F(), grp = (f.fv.cnt ?? 0) === 4;
  for (let i = 0; i <= (grp ? 0 : f.fv.cnt ?? 0); i++) {
    // after the ring of each animal (a group: after its name); arrAge (ux3.js) is inserted at the same spot, so ours goes after the whole input
    const t = grp ? 'data-in="fv.n0"' : `data-in="fv.r${i}"`, a = h.indexOf(t); if (a < 0) continue;
    const b = h.indexOf('>', a) + 1; h = h.slice(0, b) + ID_FIELDS(i) + h.slice(b);
  }
  return h;
};
// the new cards of an arrival, in the order saveArrive creates them
let ID_X = null;
const _putRowId = putRow;
putRow = function (table, list, id, patch, isNew) {
  if (table === 'collection' && isNew && ID_X && patch) {
    const i = ID_X.n++, v = ID_X.v, t = k => String(v[k + i] || '').trim();
    const add = {zims: t('z').slice(0, 60), kw: t('k').slice(0, 60), state: t('st').slice(0, 500)};
    if (add.state) add.state_at = new Date(ID_X.at || Date.now()).toISOString();
    patch = Object.assign({}, patch, add);
  }
  return _putRowId(table, list, id, patch, isNew);
};
const _saveArriveId = saveArrive;
saveArrive = async function () {
  const f = F(); ID_X = {v: f.fv, n: 0, at: typeof atMs === 'function' ? atMs() : Date.now()};
  try { return await _saveArriveId(); } finally { ID_X = null; }
};
// «Stan» from «Ocena»
function scStatePl(fv) {
  const list = Array.isArray(fv?.scales) ? fv.scales : [];
  return list.map((s, i) => {
    if (!scValid(s)) return '';
    const r = fv.ratings?.[i]; if (!Number.isInteger(r) || r < 0) return '';
    const name = typeof s === 'string' ? SC_BASE[s][0][0] : s.name, lab = typeof s === 'string' ? (SC_BASE[s][r + 1] || [])[0] : (s.options[r] || {}).label;
    return lab ? name + ': ' + lab : '';
  }).filter(Boolean).join(' · ').slice(0, 500);
}
async function stateFromScore(x) {
  if (!x || x.k !== 'score' || x.f?.place) return;
  const text = scStatePl(x.f); if (!text) return;
  const a = anByName(x.bird); if (!a || a.status === 'out') return;
  const was = a.state_at ? new Date(a.state_at).getTime() : 0;
  if (a.state_rec !== x.id && was > x.at) return; // a newer state (typed or assessed) stays
  if (a.state === text && a.state_rec === x.id) return;
  try { await putAnimal(a.id, {state: text, state_at: new Date(x.at).toISOString(), state_rec: x.id}); } catch (e) { console.warn('state', e); }
}
const _addRecordId = addRecord;
addRecord = async function (...args) { const x = await _addRecordId(...args); await stateFromScore(x); return x; };
const _updateRecordId = updateRecord;
updateRecord = async function (...args) { const x = await _updateRecordId(...args); await stateFromScore(x); return x; };
// the list: numbers under the name, search by them
const _animalRowsId = animalRows;
animalRows = function (list, checks) {
  let h = _animalRowsId(list, checks);
  for (const a of list) {
    const ids = [a.zims && 'ZIMS ' + a.zims, a.kw && 'KW ' + a.kw].filter(Boolean).join(' · '); if (!ids) continue;
    const t = `data-ani="${a.id}"`, i = h.indexOf(t); if (i < 0) continue;
    const s = h.indexOf('<small>', i), e = s < 0 ? -1 : h.indexOf('</small>', s); if (e < 0) continue;
    const cur = h.slice(s + 7, e).replace('&nbsp;', '');
    h = h.slice(0, s + 7) + (cur ? cur + ' · ' : '') + esc(ids) + h.slice(e);
  }
  return h;
};
const _animalsByPlaceId = animalsByPlace;
animalsByPlace = function (checks, q) {
  if (!q) return _animalsByPlaceId(checks, q);
  const hit = anActive().filter(a => key((a.zims || '') + ' ' + (a.kw || '')).includes(q));
  if (!hit.length) return _animalsByPlaceId(checks, q);
  const h = _animalsByPlaceId(checks, q);
  const shown = new Set([...h.matchAll(/data-ani="([^"]+)"/g)].map(m => m[1])), extra = hit.filter(a => !shown.has(a.id));
  if (!extra.length) return h;
  const head = `<div class="bl-pg"><span>${L('Numer ZIMS / KW', 'Номер ZIMS / KW', 'ZIMS / KW number')}</span><span class="pgr">${extra.length}</span></div>`;
  return h.includes('class="empty"') ? head + animalRows(extra, checks) : head + animalRows(extra, checks) + h;
};
document.head.insertAdjacentHTML('beforeend', `<style>
.idrow{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:6px}.idrow .inp{min-width:0}
.inj>.inp[data-in^="fv.st"]{margin-top:6px}
.bl-facts>div.wide{grid-column:1/-1}.bl-facts>div.wide dd{white-space:normal;overflow-wrap:anywhere}
.bl-facts .strecb{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;width:100%;padding:0;border:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}.bl-facts .strecb svg{flex:none;margin-top:2px;color:var(--muted)}
.bl-facts>div.strec:has(.strecb):hover{box-shadow:0 0 0 2px var(--accent) inset}
</style>`);
// «Stan zwierzęcia» → the condition chart (owner's request 19.12.2026): tapping «Stan» in the card opens charts.js's sheet with kind 's':
// every «Ocena» of the animal with scales; one line per scale on a common axis (top — as usual, bottom — the worst answer of that scale;
// a point has its answer's colour); «nie udało się ocenić» leaves a gap; non-ordinal scales (parenting, stool) only in the table.
// Range chips / own dates as for weight; settings — which scales are drawn («h:<scale>» per user); the table lists the assessments
// (a row opens it; a state typed by hand is the first row); «Oceń stan» opens a new «Ocena» for the animal.
const ST_NOMINAL = ['parenting', 'stool'];
const stScores = a => D.rec.filter(r => r.k === 'score' && key(r.bird) === key(a.name) && !r.f?.place && Array.isArray(r.f?.scales) && r.f.scales.some(scValid) && r.f.ratings?.some(n => Number.isInteger(n) && n >= 0)).sort((x, y) => x.at - y.at);
// series: scale id → {s, pts: [{at, y (0 best … 1 worst), color, label, r}]}
function stSeries(recs) {
  const m = new Map();
  for (const r of recs) (r.f.scales || []).forEach((s, i) => {
    if (!scValid(s) || ST_NOMINAL.includes(scId(s))) return;
    const n = r.f.ratings?.[i], ch = scChoices(s); if (!Number.isInteger(n) || n < 0 || !ch[n]) return;
    const id = scId(s); if (!m.has(id)) m.set(id, {s, pts: []});
    m.get(id).pts.push({at: r.at, y: ch.length > 1 ? n / (ch.length - 1) : 0, color: SC_COLORS[ch[n].color] || SC_COLORS[4], label: ch[n].label, r});
  });
  return m;
}
const ST_LINE = ['#2f7d62', '#b0702a', '#3d6fb4', '#8a4fb0', '#b23a4a', '#5c7d2f', '#2a8fa0', '#7a5c3d'];
CH_SRC.s = {
  of: id => anById(id), name: a => anLine(a),
  title: () => L('Stan zwierzęcia', 'Состояние животного', 'Animal condition'), icon: 'list', g: 'g-health',
  pts: a => stScores(a).map(r => ({at: r.at, v: 0, r})),
  big: () => false, fmt: () => '', dfmt: () => '', axis: () => '',
  count: L('Oceny', 'Оценки', 'Assessments'),
  add: a => canWrite() && a.status !== 'out' ? `<button class="bl-btn" data-stnew="${esc(a.id)}">${ic('plus', 17)}${L('Oceń stan', 'Оценить состояние', 'Assess condition')}</button>` : '',
  tip: p => [scSummary(p.r.f)].concat(p.r.note ? [p.r.note.slice(0, 80)] : []),
  tiles: (a, pts) => `<div class="chtiles sttiles"><div class="stnow"><span>${L('Teraz', 'Сейчас', 'Now')}</span><b>${esc(a.state || '—')}</b>${a.state_at ? `<small>${a.state_rec ? L('z oceny', 'из оценки', 'from an assessment') : L('wpisano ręcznie', 'введено вручную', 'typed by hand')} · ${esc(fDay(new Date(a.state_at).getTime()))}</small>` : ''}</div><div><span>${L('Oceny w okresie', 'Оценки за период', 'Assessments in period')}</span><b>${pts.length}</b>${pts.length ? `<small>${L('ostatnia', 'последняя', 'latest')} ${esc(fDay(pts[pts.length - 1].at))}</small>` : ''}</div></div>`,
  sets: (a, o, all, tog) => { const ser = [...stSeries(all.map(p => p.r)).values()]; return ser.length ? `<div class="sub2" style="margin:0">${L('Linie na wykresie', 'Линии на графике', 'Lines on the chart')}</div>` + ser.map((x, i) => tog('h:' + scId(x.s), `<span class="stkey" style="--c:${ST_LINE[i % ST_LINE.length]}"></span>${esc(scName(x.s))}`, !o['h:' + scId(x.s)]).replace(`data-v="${o['h:' + scId(x.s)] ? '1' : '0'}"`, `data-v="${o['h:' + scId(x.s)] ? '0' : '1'}"`)).join('') : `<p class="tip">${L('Brak ocen ze skalami.', 'Нет оценок по шкалам.', 'No assessments with scales.')}</p>`; },
  head: () => `<div class="chhead sthead"><span>${L('Data', 'Дата', 'Date')}</span><span>${L('Ocena', 'Оценка', 'Assessment')}</span></div>`,
  rows: (a, pts) => {
    const man = a.state && !a.state_rec ? `<div class="chrow strow man"><span><b>${esc(a.state_at ? fDay(new Date(a.state_at).getTime()) : '—')}</b><small>${L('wpisano ręcznie', 'введено вручную', 'typed by hand')}</small></span><span class="stsum">${esc(a.state)}</span></div>` : '';
    return man + pts.slice().reverse().map(p => { const r = p.r, worst = (r.f.scales || []).reduce((w, s, i) => { const n = r.f.ratings?.[i], ch = scValid(s) ? scChoices(s) : []; return Number.isInteger(n) && n >= 0 && ch[n] && !ST_NOMINAL.includes(scId(s)) ? Math.max(w, ch[n].color) : w; }, -1);
      return `<button class="chrow strow" data-rec="${esc(r.id)}"><span><b>${esc(fDay(p.at))}</b><small>${esc(fTime(p.at))}</small></span><span class="stsum">${worst >= 0 ? `<i style="background:${SC_COLORS[worst]}"></i>` : ''}${esc(scSummary(r.f))}</span></button>`; }).join('');
  },
  svg: (a, pts, x0, x1, o) => {
    chDim();
    const ser = [...stSeries(pts.map(p => p.r)).values()].map((x, i) => Object.assign(x, {c: ST_LINE[i % ST_LINE.length]})).filter(x => !o['h:' + scId(x.s)]);
    if (!pts.length) return `<p class="empty">${L('W tym okresie brak ocen', 'За этот период оценок нет', 'No assessments in this period')}</p>`;
    const l = 20, r = CP.r, t = CP.t, b = CP.b, W = CW, H = CHH, xs = Math.max(x1 - x0, 1);
    const X = at => l + (at - x0) / xs * (W - l - r), Y = y => t + y * (H - t - b);
    const bands = [0, 1 / 3, 2 / 3, 1].map((y, i) => `<line class="chg" x1="${l}" x2="${W - r}" y1="${Y(y).toFixed(1)}" y2="${Y(y).toFixed(1)}"/><circle cx="8" cy="${Y(y).toFixed(1)}" r="5" fill="${SC_COLORS[i]}"/>`).join('');
    const xl = (CW < 500 ? [0, 0.5, 1] : [0, 1 / 3, 2 / 3, 1]).map((k, i) => `<text x="${X(x0 + (x1 - x0) * k).toFixed(1)}" y="${H - 8}" text-anchor="${i === 0 ? 'start' : k === 1 ? 'end' : 'middle'}">${esc(fDate(x0 + (x1 - x0) * k))}</text>`).join('');
    const lines = ser.map((x, si) => { const off = (si - (ser.length - 1) / 2) * 3; // lines sharing a level stay apart
      const d = x.pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.at).toFixed(1)} ${(Y(p.y) + off).toFixed(1)}`).join(' ');
      return `${x.pts.length > 1 ? `<path class="stl" d="${d}" stroke="${x.c}"/>` : ''}${x.pts.map(p => `<circle class="std" cx="${X(p.at).toFixed(1)}" cy="${(Y(p.y) + off).toFixed(1)}" r="5" fill="${p.color}" stroke="${x.c}"><title>${esc(scName(x.s) + ': ' + p.label)}</title></circle>`).join('')}`; }).join('');
    return `<svg class="chsvg stsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L('Wykres stanu', 'График состояния', 'Condition chart'))}" data-chsvg="1">${bands}${xl}${lines}<line class="chx" x1="0" x2="0" y1="${t}" y2="${H - b}" visibility="hidden"/><rect class="chhit" x="${l}" y="0" width="${W - l - r}" height="${H - b}"/></svg><div class="chtip sttip" hidden></div><p class="stcap"><i style="background:${SC_COLORS[0]}"></i>${L('góra — jak zwykle', 'верх — как обычно', 'top — as usual')}<i style="background:${SC_COLORS[3]}"></i>${L('dół — najgorsza odpowiedź skali', 'низ — худший ответ шкалы', 'bottom — the scale’s worst answer')}</p>`;
  },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-stnew]'); if (!b) return;
  e.preventDefault(); st.chart = null; newAdd({kind: 'score', step: 'form', ani: b.dataset.stnew}); render();
});
document.head.insertAdjacentHTML('beforeend', `<style>
.sttiles{grid-template-columns:2fr 1fr!important}.sttiles .stnow b{font:700 14.5px/1.3 var(--font-text)}
.stkey{display:inline-block;width:18px;height:4px;margin-right:8px;border-radius:2px;background:var(--c);vertical-align:middle}
.chtog>span{display:flex;align-items:center}
.stsvg .stl{fill:none;stroke-width:2.4;stroke-linejoin:round;opacity:.85}.stsvg .std{stroke-width:2}.stcap{display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px;margin:6px 4px 0;font:600 11.5px/1.3 var(--font-text);color:var(--muted)}.stcap i{width:9px;height:9px;border-radius:50%;margin-left:4px}
.sttip{max-width:88%;white-space:normal;text-align:center}.sttip b{font:700 12.5px/1.25 var(--font-text)}
.sthead,.strow{grid-template-columns:84px 1fr!important}.sthead span:nth-child(2){text-align:left!important}
.strow>.stsum{display:flex;flex-direction:row;gap:8px;align-items:flex-start;font:600 13.5px/1.3 var(--font-text);text-align:left}.strow .stsum i{flex:none;width:10px;height:10px;margin-top:4px;border-radius:50%}
.strow.man{cursor:default}
</style>`);
