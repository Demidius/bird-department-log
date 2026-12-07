// weigh.js — v2: «Ważenie» (weighing) is its own kind, apart from «Zabieg» (procedure) (loads after plans.js, before main.js).
// New kind 'weigh' (type 'obs', f.k 'weigh', f.w + f.wu g / kg) in «Health» next to «Zabieg»; its form is just the weight (one animal, several —
// a box for each, or an enclosure — the boxes in the place.js list), the description, time and photo. Animals left without a weight get no record.
// «Zabieg» no longer shows the weight field nor the «Ważenie» chip (both stay when editing an old record that has them — the stored indexes
// of OPT.proc do not change). Old procedure records with only «Ważenie» read as «Ważenie · 1,2 kg». Regular weighing (plans.js) writes 'weigh'.
// The enclosure list (place.js plList) shows its weight boxes for 'weigh' (it checks the kind 'proc'), and none for «Zabieg».
KINDS.proc = ['health', 'clipboard', () => L('Zabieg', 'Процедура', 'Procedure')];
KINDS.weigh = ['health', 'scale', () => L('Ważenie', 'Взвешивание', 'Weighing')];
if (!WHAT.health.includes('weigh')) WHAT.health.splice(WHAT.health.indexOf('proc') + 1, 0, 'weigh');
const wFmt = f => f.w != null ? `${String(f.w).replace('.', lang === 'en' ? '.' : ',')} ${f.wu || 'kg'}` : '';
const procOnlyWeigh = r => r.k === 'proc' && Array.isArray(r.f.kind) && r.f.kind.length === 1 && r.f.kind[0] === 0 && r.f.w != null;
const _recTitleWg = recTitle;
recTitle = function (r) {
  if (r.k === 'weigh' || procOnlyWeigh(r)) return kName('weigh') + (r.f.w != null ? ' · ' + wFmt(r.f) : '');
  return _recTitleWg(r);
};
// the form
const _fieldHTMLWg = fieldHTML;
fieldHTML = function (x) {
  const f = F();
  if (f && f.kind === 'proc' && x[0] === 'weight' && f.fv.w == null) return ''; // the weight is «Ważenie» now
  const h = _fieldHTMLWg(x);
  if (f && f.kind === 'proc' && x[0] === 'chips' && x[1] === 'kind' && !(f.fv.kind || []).includes(0)) return h.replace(/<button class="bl-chip phrase" data-fv="kind" data-i="0"[^>]*>[\s\S]*?<\/button>/, '');
  return h;
};
const _genericFormWg = genericForm;
genericForm = function () {
  const f = F(); if (!f || f.kind !== 'weigh') return _genericFormWg();
  return `<div class="formbody">${targetChip(!!f.edit)}${fieldHTML(['weight', 'w', L('Masa', 'Вес', 'Weight')])}
  <label class="bl-field"><span>${descLbl()}</span>${area('note', f.note)}</label>${perAnimal()}${whenPhoto()}</div>${saveBtn()}`;
};
const _saveFormWg = saveForm;
saveForm = async function () {
  const f = F(); if (!f || f.kind !== 'weigh' || f.edit) return _saveFormWg();
  const err = m => { f.err = m; render(); }, wOf = a => num(getP(f, `pa.${a.id}.w`));
  if (f.target === 'animal') { if (!(num(f.fv.w) > 0)) return err(L('Wpisz masę', 'Впиши вес', 'Enter the weight')); return _saveFormWg(); }
  const list = tgt(), no = list.filter(a => !(wOf(a) > 0));
  if (!list.length) return err(L('Zaznacz zwierzęta', 'Отметь животных', 'Tick the animals'));
  if (list.length && no.length === list.length) return err(L('Wpisz masę', 'Впиши вес', 'Enter the weight'));
  if (!no.length) return _saveFormWg();
  // the ones left without a weight get no record
  if (f.target === 'multi') { const prev = new Set(st.multi); no.forEach(a => st.multi.delete(a.id)); try { return await _saveFormWg(); } finally { if (st.add === f) st.multi = prev; } }
  const off = (f.off || []).slice(); f.off = off.concat(no.map(a => a.id));
  try { return await _saveFormWg(); } finally { if (st.add === f) f.off = off; }
};
// place.js plList: weight boxes for «Ważenie», none for «Zabieg» (the list keys the boxes on the kind 'proc')
const _plListW = plList;
plList = function () {
  const f = F(); if (!f || !['weigh', 'proc'].includes(f.kind)) return _plListW();
  const k = f.kind; f.kind = k === 'weigh' ? 'proc' : 'proc-'; try { return _plListW(); } finally { f.kind = k; }
};
