// place.js — v2: a record for an enclosure goes to the cards of its animals (loads after ux4.js, before main.js).
// The form of a place record lists the animals of the place and of the places inside it, all ticked: tick off the ones it is not about.
// Weighing («Zabieg / ważenie») and «Ocena» are typed right in the list (weight box / 1–5 per animal).
// Saving: each ticked animal gets its own record (as «several animals» from the animal list) with f.via = the place and, for 2+, a shared
// f.batch — the journals show such records as one row (place · N animals, each with its weight / score). Only animals with a score get «Ocena».
// PLACE_ONE (temperature) stays a record of the place only; PLACE_LIST (supplemental feeding — one shared plan) stays one record of the place
// with f.ani = the ticked animals; nobody ticked → a record of the place only (f.noani). model.js recsOf shows place records in the animal cards.
const PLACE_ONE = ['temp'], PLACE_LIST = ['feed'];
const plAnimals = f => { const p = plById(f.plc); return p ? [p, ...plDesc(p.id)].flatMap(anOfPlace) : []; };
const plOn = f => plAnimals(f).filter(a => !(f.off || []).includes(a.id));
const _tgtP = tgt;
tgt = function () { const f = F(); if (f && (f.target === 'place' || f.asPlace)) return f.edit || PLACE_ONE.includes(f.kind) ? [] : plOn(f); return _tgtP(); };
const plMany = f => !!f && f.target === 'place' && !f.edit && !PLACE_ONE.includes(f.kind) && !PLACE_LIST.includes(f.kind) && plOn(f).length > 0;

/* ---------- the list in the form ---------- */
function plList() {
  const f = F(), all = plAnimals(f), off = new Set(f.off || []), on = all.filter(a => !off.has(a.id)), w = f.kind === 'proc', sc = f.kind === 'score', p = plById(f.plc);
  const lab = L('Kogo dotyczy', 'Кого касается', 'Who it concerns');
  if (!all.length) return fld(lab, `<p class="plnone">${L('Tu nie ma zwierząt — wpis zostanie w karcie miejsca', 'Здесь нет животных — запись останется в карточке места', 'No animals here — the record stays on the place card')}</p>`);
  const units = w ? `<div class="seg2">${['g', 'kg'].map(u => `<button data-fv="wu" data-u="${u}" aria-pressed="${(f.fv.wu || 'kg') === u}">${u}</button>`).join('')}</div>` : '';
  const row = a => { const o = !off.has(a.id), pv = getP(f, `pa.${a.id}.v`), here = plByName(anEncl(a)), sub = here && p && here.id !== p.id ? plName(here) : '';
    return `<div class="inj plk${o ? '' : ' off'}"><div class="injh"><button type="button" class="plck" data-plk="${a.id}" role="checkbox" aria-checked="${o}"><span class="box">${o ? ic('check', 14, 3) : ''}</span><span class="bl-av sm2">${esc(anInit(a))}</span><span class="pln"><b>${esc(anLine(a))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>${o && w ? `<span class="win">${inpt(`pa.${a.id}.w`, getP(f, `pa.${a.id}.w`), '0,00', `inputmode="decimal" aria-label="${L('Masa', 'Вес', 'Weight')}"`)}<em>${f.fv.wu || 'kg'}</em></span>` : ''}</div>${o && sc ? `<div class="bl-score">${[1, 2, 3, 4, 5].map(n => `<button data-pv="${a.id}" data-n="${n}" aria-pressed="${pv === n}">${n}</button>`).join('')}</div>` : ''}</div>`; };
  const hint = !on.length ? L('nikt — wpis zostanie tylko w karcie miejsca', 'никого — запись останется только в карточке места', 'nobody — the record stays on the place card only')
    : PLACE_LIST.includes(f.kind) ? L('wpis pokaże się w ich kartach', 'запись появится в их карточках', 'the record shows on their cards')
    : w ? L('wpis i masa trafią do karty każdego', 'запись и вес попадут в карточку каждого', 'the record and weight go to each card')
    : sc ? L('ocena trafi do karty każdego', 'оценка попадёт в карточку каждого', 'the score goes to each card') : L('wpis trafi do karty każdego', 'запись попадёт в карточку каждого', 'the record goes to each card');
  return fld(`${lab} <i class="opt">— ${on.length}/${all.length} · ${hint}</i>${units}`, `<div class="injl pll">${all.map(row).join('')}${all.length > 1 ? `<button type="button" class="allok" data-plkall="${on.length === all.length ? 0 : 1}">${on.length === all.length ? L('Odznacz wszystkie', 'Снять все', 'Untick all') : L('Zaznacz wszystkie', 'Отметить все', 'Tick all')}</button>` : ''}</div>`, 'plfld');
}
const _targetChipP = targetChip;
targetChip = function (noChange) { const h = _targetChipP(noChange), f = F(); return f && f.target === 'place' && f.step === 'form' && !f.edit && !PLACE_ONE.includes(f.kind) ? h + plList() : h; };
// weight and score of a place are in the list
const _fieldHTMLP = fieldHTML;
fieldHTML = function (x) { const f = F(); return ['weight', 'score'].includes(x[0]) && f && f.target === 'place' && !f.edit ? '' : _fieldHTMLP(x); };
// «Individually» notes (and doses) for each ticked animal, as for several animals
const _perAnimalP = perAnimal;
perAnimal = function (med) {
  const f = F(); if (!plMany(f)) return _perAnimalP(med);
  f.target = 'multi'; f.asPlace = 1; try { return _perAnimalP(med); } finally { f.target = 'place'; delete f.asPlace; }
};
// «Ocena» and «Podanie leku» for a place once it has animals
const _stepWhatP = stepWhat;
stepWhat = function () {
  let h = _stepWhatP(); const f = F(); if (!f || f.target !== 'place' || !tgt().length) return h;
  const btn = k => `<button class="tbtn" data-kind="${k}"><span class="bl-badge sm">${ic(kIcon(k), 18)}</span><span>${kName(k)}</span></button>`;
  for (const [g, k] of [['health', 'tdose'], ['obs', 'score']]) {
    if (h.includes(`data-kind="${k}"`)) continue;
    const i = h.indexOf(`<div class="g-${g}">`), j = i < 0 ? -1 : h.indexOf('</div></div>', i); if (j >= 0) h = h.slice(0, j) + btn(k) + h.slice(j);
  }
  return h;
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-plk],[data-plkall]'), f = F(); if (!b || !f || f.target !== 'place') return;
  e.preventDefault(); e.stopImmediatePropagation();
  const off = new Set(f.off || []);
  if (b.dataset.plk) off.has(b.dataset.plk) ? off.delete(b.dataset.plk) : off.add(b.dataset.plk);
  else if (b.dataset.plkall === '1') off.clear(); else plAnimals(f).forEach(a => off.add(a.id));
  f.off = [...off]; render();
}, true);

/* ---------- saving ---------- */
const _saveFormPl = saveForm;
saveForm = async function () {
  const f = F(); if (!f || f.target !== 'place' || f.edit || PLACE_ONE.includes(f.kind)) return _saveFormPl();
  const p = plById(f.plc), list = plOn(f), err = m => { f.err = m; render(); };
  delete f.fv.ani; delete f.fv.noani; delete f.fv.via; delete f.fv.batch;
  if (['score', 'tdose'].includes(f.kind) && !list.length) return err(L('Zaznacz zwierzęta', 'Отметь животных', 'Tick the animals'));
  if (!plMany(f)) { if (list.length) f.fv.ani = list.map(a => a.name); else f.fv.noani = 1; return _saveFormPl(); } // one record of the place
  const who = f.kind === 'score' ? list.filter(a => getP(f, `pa.${a.id}.v`)) : list;
  if (!who.length) return err(L('Wybierz ocenę', 'Выбери оценку', 'Pick a score'));
  const prev = st.multi;
  st.multi = new Set(who.map(a => a.id)); f.target = 'multi'; f.fv.via = p.name; if (who.length > 1) f.fv.batch = uuid();
  try { return await _saveFormPl(); }
  finally { if (st.add === f) { f.target = 'place'; st.multi = prev; delete f.fv.via; delete f.fv.batch; render(); } }
};

/* ---------- journals: records saved together show as one row ---------- */
function batchHTML(rs) {
  const r = rs[0], via = r.f.via ? plName(plByName(r.f.via)) || r.f.via : '', n = rs.length + ' ' + L('zwierząt', 'животных', 'animals');
  const val = x => x.f.w != null ? ` ${x.f.w} ${x.f.wu || 'kg'}` : x.f.v ? ` ${x.f.v}/5` : '';
  const list = rs.map(x => { const a = anByName(x.bird); return (a ? suffix(a) || a.name : x.bird) + val(x); }).join(' · ');
  const t = r.k === 'proc' && r.f.w != null ? kName('proc') + (r.f.kind ? ': ' + pick(r.f.m ? 'proc_m' : 'proc', r.f.kind) : '') : r.k === 'score' ? kName('score') : recTitle(r);
  return recHTML(r).replace(/<b>[\s\S]*?<\/b><span>[\s\S]*?<\/span>/, `<b>${esc(t)}</b><span>${esc(via ? via + ' · ' + n : n)}</span><small class="bgrp">${esc(list)}</small>`);
}
recsByDay = function (list) {
  let d = '', h = '';
  for (let i = 0; i < list.length; i++) {
    const r = list[i], k = dayKey(r.at); if (k !== d) { d = k; h += `<div class="bl-day log-day">${relDay(r.at)}</div>`; }
    const g = r.f.batch ? list.slice(i).filter(x => x.f.batch === r.f.batch) : [];
    if (g.length > 1) { h += batchHTML(g); list = list.filter((x, j) => j <= i || x.f.batch !== r.f.batch); } else h += recHTML(r);
  }
  return h;
};
document.head.insertAdjacentHTML('beforeend', '<style>.plfld>span{display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px}.plfld>span .seg2{margin-left:auto}.pll .plk .injh{gap:8px}.plck{flex:1;min-width:0;display:flex;align-items:center;gap:10px;min-height:44px;padding:0;border:0;background:none;color:var(--ink);text-align:left;font:inherit;cursor:pointer}.plck .box{flex:none;width:22px;height:22px;border-radius:7px;border:2px solid var(--ctl-line);display:flex;align-items:center;justify-content:center;color:var(--on-accent)}.plck[aria-checked=true] .box{background:var(--accent);border-color:var(--accent)}.plck .pln{min-width:0;display:flex;flex-direction:column}.plck .pln b{overflow-wrap:anywhere}.plck .pln small{font:500 12px/1.3 var(--font-text);color:var(--muted)}.plk.off .plck .bl-av,.plk.off .plck .pln{opacity:.45}.plk .win{flex:none}.plk .bl-score{margin-top:8px}.bl-rec .bgrp{display:block;color:var(--ink);font-weight:600}.plnone{margin:0;color:var(--muted);font:500 14px/1.4 var(--font-text)}</style>');
