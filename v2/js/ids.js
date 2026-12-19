// ids.js — Nr ZIMS, Nr KW and «Stan zwierzęcia» as real fields of every animal (owner's request 19.12.2026, after Maciek's report:
// a new animal had nowhere to put them, so the inventory report showed them empty). Columns collection.zims / kw / state / state_at /
// state_rec (migration 20261219_animal_ids). The edit form (forms.js animalEdit) and the card (views.js) follow the report's order.
//   • «Przybycie»: every animal of the arrival gets «Nr ZIMS» + «Nr KW» and «Stan zwierzęcia» (a group — one set);
//   • «Stan» follows the animal's latest «Ocena»: saving (or editing) an assessment with scales writes its description
//     («Stan ogólny: Je i porusza się jak zwykle · Apetyt…: Ponad 75%», in Polish, answers «nie udało się ocenić» left out)
//     into collection.state with state_at = the assessment time and state_rec = its record; an older assessment never
//     overwrites a newer state (typed by hand or assessed); the card's «Stan» opens that assessment;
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
.bl-facts .strecb{padding:0;border:0;background:none;color:var(--accent);font:inherit;text-align:left;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;cursor:pointer}
</style>`);
