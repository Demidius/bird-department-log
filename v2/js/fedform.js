// fedform.js — v2: the feeding record (kind 'fed') has its own page (loads after planfeed.js, before addnew.js).
// «Done» on a feeding task (planfeed.js plEntry) and «Karmienie» in «What» (Care group) open it: how much was eaten (0–100 %),
// possible reason when not everything was eaten, regurgitation, activity and general state while eating, description,
// then the food: food (typed or chosen from the list — the list also has foods used before), size, quantity, food state,
// supplements, how given. A feeding regular procedure keeps the same food fields as defaults for each time.
// The animal card shows «Last feeding» when the animal has a feeding record.
// Stored in f: ate (index → %), frej, regurg, fact, fcond, food (text), fsize, fqty, fstate, fsup [], fhow.
const FD_FOOD = [['Mysz', 'Szczur', 'Pisklę kurze', 'Przepiórka', 'Świerszcze', 'Szarańcza', 'Karaczany', 'Mącznik', 'Zofobas', 'Ryba', 'Pokarm roślinny', 'Owoce'],
  ['Мышь', 'Крыса', 'Цыплёнок', 'Перепел', 'Сверчки', 'Саранча', 'Тараканы', 'Мучной червь', 'Зофобас', 'Рыба', 'Растительный корм', 'Фрукты'],
  ['Mouse', 'Rat', 'Chick', 'Quail', 'Crickets', 'Locusts', 'Cockroaches', 'Mealworms', 'Superworms', 'Fish', 'Plant food', 'Fruit']];
OPT.fdfood = () => LA(...FD_FOOD);
OPT.fdsize = () => LA(['Osesek', 'Podrostek', 'Skoczek', 'Dorosły', 'Małe', 'Średnie', 'Duże'], ['Голыш', 'Пушок', 'Бегунок', 'Взрослый', 'Мелкие', 'Средние', 'Крупные'], ['Pinky', 'Fuzzy', 'Hopper', 'Adult', 'Small', 'Medium', 'Large']);
OPT.fdstate = () => LA(['Żywy', 'Rozmrożony', 'Świeżo zabity'], ['Живой', 'Размороженный', 'Свежеубитый'], ['Live', 'Thawed', 'Freshly killed']);
OPT.fdsup = () => LA(['Wapń', 'Wapń + D3', 'Witaminy'], ['Кальций', 'Кальций + D3', 'Витамины'], ['Calcium', 'Calcium + D3', 'Vitamins']);
OPT.fdhow = () => LA(['Pęsetą', 'W misce', 'Wypuszczony do terrarium', 'Z ręki'], ['Пинцетом', 'В миске', 'Выпустить в террариум', 'С руки'], ['With tweezers', 'In a bowl', 'Released into the enclosure', 'By hand']);
OPT.fdate = () => ['0%', '25%', '50%', '75%', '100%'];
OPT.fdact = () => LA(['Bardzo aktywny', 'Aktywny', 'Spokojny', 'Ospały', 'Bez zainteresowania'], ['Очень активно', 'Активно', 'Спокойно', 'Вяло', 'Без интереса'], ['Very active', 'Active', 'Calm', 'Sluggish', 'No interest']);
OPT.fdcond = () => LA(['Dobry', 'Zadowalający', 'Niepokojący', 'Zły'], ['Хорошее', 'Удовлетворительное', 'Настораживает', 'Плохое'], ['Good', 'Fair', 'Concerning', 'Poor']);
OPT.fdrej = () => LA(['Linienie', 'Przed linieniem', 'Hibernacja / brumacja', 'Stres', 'Nieznana'], ['Линька', 'Перед линькой', 'Зимовка', 'Стресс', 'Неизвестно'], ['Shedding', 'Before shedding', 'Brumation', 'Stress', 'Unknown']);
const FED_PLAN = ['food', 'fsize', 'fqty', 'fqu', 'fstate', 'fsup', 'fhow'];
// which sizes fit the food: rodents — pinky … adult; chicks, quails, insects, fish and typed food — small / medium / large;
// plant food, fruit or no food — no size
const fedSizes = t => { const k = key(t || ''); if (!k || t === FD_OTHER) return [];
  for (const l of FD_FOOD) { const i = l.findIndex(x => key(x) === k); if (i >= 0) return i <= 1 ? [0, 1, 2, 3] : i <= 9 ? [4, 5, 6] : []; }
  return [4, 5, 6]; };
// the food state (live / thawed / freshly killed) — only for animal food (and typed food); not for plant food, fruit or no food
const fedHasState = t => { const k = key(t || ''); if (!k || t === FD_OTHER) return false;
  for (const l of FD_FOOD) { const i = l.findIndex(x => key(x) === k); if (i >= 0) return i <= 9; }
  return true; };
// quantity in grams by default; kilograms or pieces
const FD_QU = () => [['g', 'g'], ['kg', 'kg'], ['szt', L('szt.', 'шт.', 'pcs')]];
const fedQty = f => !f.fqty ? '' : f.fqu === 'szt' ? `×${f.fqty}` : `${f.fqty} ${f.fqu === 'kg' ? 'kg' : 'g'}`;
if (!WHAT.keep.includes('fed')) WHAT.keep.splice(WHAT.keep.indexOf('diet') + 1, 0, 'fed');

// a food from the list is shown in the current language whatever language it was saved in; typed food stays as typed
const fedFood = t => { const k = key(t || ''); if (!k) return ''; for (const l of FD_FOOD) { const i = l.findIndex(x => key(x) === k); if (i >= 0) return OPT.fdfood()[i]; } return String(t).trim(); };
const fedFoods = () => { const base = OPT.fdfood(), used = [];
  for (const r of D.rec) if ((r.k === 'fed' || (r.k === 'plan' && r.f.pk === 3)) && r.f.food) { const n = fedFood(r.f.food); if (!base.concat(used).some(x => key(x) === key(n))) used.push(n); }
  return base.concat(used.sort((a, b) => a.localeCompare(b))); };
const fedLine = f => [fedFood(f.food), pick('fdsize', f.fsize), fedQty(f), pick('fdstate', f.fstate)].filter(Boolean).join(' · ');
const fedPct = f => f.ate != null && OPT.fdate()[f.ate] ? OPT.fdate()[f.ate] : '';

// the food: one list (a drop-down with search when long, select.js) + «Other…» that opens a field to type it
const FD_OTHER = '__other';
const fedIsList = t => fedFoods().some(x => key(x) === key(t || ''));
function fedFoodFields(v) {
  if (v.food === FD_OTHER) v.fdo = 1; else if (fedIsList(v.food)) delete v.fdo;
  const typed = v.fdo || (String(v.food || '').trim() && !fedIsList(v.food)), cur = typed ? '' : key(fedFood(v.food));
  const sz = fedSizes(typed ? (v.food === FD_OTHER ? '' : v.food) : v.food), qu = v.fqu || 'g', food = typed ? (v.food === FD_OTHER ? '' : v.food) : v.food;
  return fld(L('Pokarm', 'Корм', 'Food'), `<div class="bl-chips fdfood">${fedFoods().map(t => `<button class="bl-chip phrase" data-fv="food" data-s="${esc(t)}" aria-pressed="${!!cur && cur === key(t)}">${esc(t)}</button>`).join('')}<button class="bl-chip phrase" data-fv="food" data-s="${FD_OTHER}" aria-pressed="${!!typed}">${L('Inny…', 'Другой…', 'Other…')}</button></div>${typed ? inpt('fv.food', v.food === FD_OTHER ? '' : v.food, L('wpisz pokarm', 'впиши корм', 'type the food'), 'style="margin-top:8px"') : ''}`)
    + (sz.length ? fld(L('Wielkość', 'Размер', 'Size'), `<div class="bl-chips">${sz.map(i => `<button class="bl-chip phrase" data-fv="fsize" data-i="${i}" aria-pressed="${v.fsize === i}">${esc(OPT.fdsize()[i])}</button>`).join('')}</div>`) : '')
    + fld(L('Ilość', 'Количество', 'Quantity'), `<div class="numrow">${inpt('fv.fqty', v.fqty, qu === 'szt' ? '1' : '0', 'inputmode="decimal"')}<div class="seg2">${FD_QU().map(([k, t]) => `<button data-fqu="${k}" aria-pressed="${qu === k}">${t}</button>`).join('')}</div></div>`)
    + (fedHasState(food) ? fieldHTML(['chips', 'fstate', L('Stan pokarmu', 'Состояние корма', 'Food state'), 'fdstate']) : '')
    + fieldHTML(['chips', 'fsup', L('Suplementy', 'Подкормка', 'Supplements'), 'fdsup', 1])
    + fieldHTML(['chips', 'fhow', L('Jak podano', 'Как давать', 'How given'), 'fdhow']);
}
function fedForm() {
  const f = F(), v = f.fv, low = v.ate != null && v.ate < 4;
  // when it was fed: right at the top (e.g. a snake fed a few days ago) — date and time, now by default
  const when = fld(L('Kiedy karmiono', 'Когда кормили', 'When it was fed'), `<input class="inp fdat" type="datetime-local" data-in="at" value="${esc(f.at || localDT(Date.now()))}" max="${localDT(Date.now() + DAY)}">`);
  const s0 = f.showAt; f.showAt = 0; const wp = whenPhoto().replace(/<button class="bl-btn" style="flex:1" data-showat="1">[\s\S]*?<\/button>/, ''); f.showAt = s0;
  return `<div class="formbody">${targetChip(!!f.edit)}
  ${when}
  ${fieldHTML(['chips', 'ate', L('Ile zjadł', 'Сколько съел', 'How much was eaten'), 'fdate'])}
  ${low ? fieldHTML(['chips', 'frej', L('Możliwa przyczyna', 'Возможная причина', 'Possible reason'), 'fdrej']) : ''}
  ${fieldHTML(['toggle', 'regurg', L('Zwrócił pokarm', 'Срыгнул', 'Regurgitated'), L('po karmieniu', 'после кормления', 'after feeding')])}
  ${fieldHTML(['chips', 'fact', L('Aktywność podczas jedzenia', 'Активность во время еды', 'Activity while eating'), 'fdact'])}
  ${fieldHTML(['chips', 'fcond', L('Stan ogólny podczas jedzenia', 'Общее состояние во время еды', 'General state while eating'), 'fdcond'])}
  <div class="sec fdsec"><span>${L('Co podano', 'Что дали', 'What was given')}</span></div>
  ${fedFoodFields(v)}
  <label class="bl-field"><span>${descLbl()}</span>${area('note', f.note, L('Jak jadł, zachowanie, uwagi…', 'Как ел, поведение, замечания…', 'How it ate, behaviour, notes…'), 3)}</label>${perAnimal()}${wp}</div>${saveBtn()}`; // «Opis» at the end, as in every form
}
const _genericFormFed = genericForm;
genericForm = function () { const f = F(); return f && f.kind === 'fed' ? fedForm() : _genericFormFed(); };
// food fields as they are saved: trimmed food, quantity as a number, empty ones dropped
const fedClean = v => { const o = {};
  if (String(v.food || '').trim() && v.food !== FD_OTHER) o.food = String(v.food).trim();
  if (v.fqty != null && v.fqty !== '') { const n = num(v.fqty); if (n != null && n > 0) o.fqty = n; }
  if (v.fhow != null) o.fhow = v.fhow;
  if (v.fstate != null && fedHasState(o.food)) o.fstate = v.fstate;
  if (v.fsize != null && fedSizes(o.food).includes(v.fsize)) o.fsize = v.fsize;
  if (o.fqty) o.fqu = ['g', 'kg', 'szt'].includes(v.fqu) ? v.fqu : 'g';
  if (Array.isArray(v.fsup) && v.fsup.length) o.fsup = v.fsup.slice();
  return o; };
const _saveFormFed = saveForm;
saveForm = async function () {
  const f = F(); if (!f || f.kind !== 'fed') {
    if (f && f.kind === 'plan') { FED_X = f.fv.pk === 3 ? fedClean(f.fv) : null; try { return await _saveFormFed(); } finally { FED_X = null; } }
    return _saveFormFed();
  }
  const v = f.fv;
  if (v.ate == null) { f.err = L('Wybierz, ile zjadł', 'Выбери, сколько съел', 'Choose how much was eaten'); return render(); }
  const food = fedClean(v); for (const k of FED_PLAN) delete v[k]; Object.assign(v, food); delete v.fdo;
  if (v.ate === 4) delete v.frej;
  if (!v.regurg) delete v.regurg;
  return _saveFormFed();
};
// a feeding plan stores the food fields too (plans.js builds its own f — they are added here)
let FED_X = null;
const _addRecordFed = addRecord;
addRecord = function (kind, bird, sp, f, ...rest) { if (kind === 'plan' && FED_X) f = Object.assign({}, f, FED_X); return _addRecordFed(kind, bird, sp, f, ...rest); };
const _updateRecordFed = updateRecord;
updateRecord = function (r, f, ...rest) { if (r && r.k === 'plan' && FED_X) f = Object.assign({}, f, FED_X); return _updateRecordFed(r, f, ...rest); };
// the plan form: the food fields under «What» when it is a feeding
const _planFormFed = planForm;
planForm = function () {
  const h = _planFormFed(), f = F(); if (!f || f.fv.pk !== 3) return h;
  const i = h.lastIndexOf('data-fv="pk"'), j = i < 0 ? -1 : h.indexOf('</div></div>', i); if (j < 0) return h;
  const box = `<div class="fdplan"><div class="sec fdsec"><span>${L('Pokarm — domyślnie', 'Корм — по умолчанию', 'Food — default')}</span></div>${fedFoodFields(f.fv)}</div>`;
  return h.slice(0, j + 12) + box + h.slice(j + 12);
};

// a typed food: the size row follows when the field is left
document.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.in === 'fv.food' && F()) render(); });
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-fqu]'); if (!b || !F()) return; e.preventDefault(); e.stopImmediatePropagation(); F().fv.fqu = b.dataset.fqu; render(); }, true);

/* ---------- how it is shown ---------- */
const _recTitleFed = recTitle;
recTitle = function (r) {
  if (r.k !== 'fed') return _recTitleFed(r);
  const t = [[fedFood(r.f.food), fedQty(r.f)].filter(Boolean).join(' '), fedPct(r.f) ? L('zjadł ', 'съел ', 'ate ') + fedPct(r.f) : ''].filter(Boolean).join(' · ');
  return kName('fed') + (t ? ': ' + t : '');
};
const _recDetailsFed = recDetails;
recDetails = function (r) {
  const out = _recDetailsFed(r), f = r.f;
  if (r.k === 'plan' && f.pk === 3) { const l = fedLine(f); if (l) out.push([L('Pokarm', 'Корм', 'Food'), l]); if (pick('fdsup', f.fsup)) out.push([L('Suplementy', 'Подкормка', 'Supplements'), pick('fdsup', f.fsup)]); if (pick('fdhow', f.fhow)) out.push([L('Jak podano', 'Как давать', 'How given'), pick('fdhow', f.fhow)]); }
  if (r.k !== 'fed') return out;
  const P = (k, v) => v && out.push([k, v]);
  P(L('Ile zjadł', 'Сколько съел', 'Eaten'), fedPct(f)); P(L('Możliwa przyczyna', 'Возможная причина', 'Possible reason'), pick('fdrej', f.frej));
  if (f.regurg) P(L('Zwrócił pokarm', 'Срыгнул', 'Regurgitated'), L('tak', 'да', 'yes'));
  P(L('Aktywność', 'Активность', 'Activity'), pick('fdact', f.fact)); P(L('Stan ogólny', 'Общее состояние', 'General state'), pick('fdcond', f.fcond));
  P(L('Pokarm', 'Корм', 'Food'), fedLine(f)); P(L('Suplementy', 'Подкормка', 'Supplements'), pick('fdsup', f.fsup)); P(L('Jak podano', 'Как давать', 'How given'), pick('fdhow', f.fhow));
  return out;
};
// animal card: the last feeding under the facts (opens the record)
const _animalCardFed = animalCard;
animalCard = function () {
  const h = _animalCardFed(), a = anById(st.ani); if (!a) return h;
  const r = recsOf(a).filter(x => x.k === 'fed').sort((x, y) => y.at - x.at)[0]; if (!r) return h;
  const i = h.indexOf('<dl class="bl-facts">'), j = i < 0 ? -1 : h.indexOf('</dl>', i); if (j < 0) return h;
  const d = Math.round((today0() - midnight(r.at)) / DAY), ago = d === 0 ? L('dziś', 'сегодня', 'today') : d === 1 ? L('wczoraj', 'вчера', 'yesterday') : L(`${d} dni temu`, `${d} дн. назад`, `${d} days ago`);
  const sub = [fDate(r.at), fedLine(r.f), fedPct(r.f) ? L('zjadł ', 'съел ', 'ate ') + fedPct(r.f) : ''].filter(Boolean).join(' · ');
  const b = `<button class="bl-who flat2 fdlast" data-rec="${esc(r.id)}"><span class="bl-av">${ic('bowl', 20)}</span><span><b>${L('Ostatnie karmienie', 'Последнее кормление', 'Last feeding')} · ${ago}</b><small>${esc(sub)}</small></span><em>${ic('chev', 18, 2.4)}</em></button>`;
  return h.slice(0, j + 5) + b + h.slice(j + 5);
};
document.head.insertAdjacentHTML('beforeend', '<style>.fdsec{margin-top:6px}.fdat{width:100%}.fdplan{display:flex;flex-direction:column;gap:14px}.fdlast{width:100%;margin-top:10px}.fdlast>em{margin-left:auto;display:flex;color:var(--muted)}.fdlast .bl-av{background:var(--keep-soft);color:var(--keep)}</style>');
