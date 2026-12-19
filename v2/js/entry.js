// entry.js — data entry polish (owner's list, 18.12.2026):
//   7) required fields are marked (a red dot after the label); after a failed «Zapisz» the empty ones are outlined;
//   9) drafts: an unfinished new record is kept on this device (localStorage «zoo-draft-<user>») and offered again — «Niedokończony wpis»
//      on «Teraz» and in «Co zapisać?»; a saved or deliberately closed form drops it;
//  11) «Nowe zlecenie»: «Pierwsze podanie» and «Powód» behind «Więcej opcji» (open when filled);
//  13) «Jak ostatnio»: «Podanie leku» and «Karmienie» offer the latest such record of this animal (always the newest one) to fill in.
// Runs after every redraw (MutationObserver), like frames.js; the inserted bits are <section>s, so frames.js leaves them alone.
const EN_REQ = {
  tstart: [['[data-in="fv.drug"]', f => String(f.fv.drug || '').trim()]], tdose: [['[data-in="fv.drug"]', f => String(f.fv.drug || '').trim()]],
  watch: [['[data-scale]', f => !!f.fv.scales?.length && f.fv.scales.every(scValid)]],
  score: [['[data-scale]', f => !!f.fv.scales?.length && f.fv.scales.every(scValid)], ['[data-fv="v"]', f => f.fv.v]], leave: [['[data-fv="why"]', f => f.fv.why != null]],
  plan: [['[data-fv="pk"], [data-tkact], [data-tksample]', f => f.fv.pk != null], ['[data-tkof]', f => f.fv.pk === 4 || f.fv.pm != null]],
};
const EN_KEY = () => 'zoo-draft-' + (typeof me !== 'undefined' ? me : '');
const enDraft = () => { try { const d = JSON.parse(store.get(EN_KEY()) || 'null'); return d && d.add && Date.now() - d.t < 7 * DAY ? d : null; } catch (_) { return null; } };
let EN_LIVE = false, EN_LAST = '';
function enSave() {
  const f = st.add;
  if (f && f.step === 'form' && !f.edit && f.kind && typeof addDirty === 'function' && addDirty()) {
    const a = Object.assign({}, f, {files: [], busy: 0, err: ''}), s = JSON.stringify({t: Date.now(), add: a});
    if (s.length < 200000 && s !== EN_LAST) { EN_LAST = s; store.set(EN_KEY(), s); } EN_LIVE = true;
  } else if (!f && EN_LIVE) { EN_LIVE = false; EN_LAST = ''; try { localStorage.removeItem(EN_KEY()); } catch (_) {} }
}
const enName = a => { const k = a.kind, an = a.target === 'animal' && a.ani ? anById(a.ani) : null, pl = a.plc ? plById(a.plc) : null;
  return [k === 'plan' ? L('Zaplanuj', 'Запланировать', 'Plan') : KINDS[k] ? kName(k) : k, an ? anLine(an) : pl ? pl.name : a.target === 'multi' ? L('kilka zwierząt', 'несколько животных', 'several animals') : ''].filter(Boolean).join(' · '); };
const enTip = d => `<section class="drafttip"><span class="bl-badge sm">${ic('pen', 16)}</span><span><b>${L('Niedokończony wpis', 'Незаконченная запись', 'Unfinished record')}</b><small>${esc(enName(d.add))} · ${relDay(d.t)} ${fTime(d.t)}</small></span><button type="button" class="bl-btn solid" data-draft="go">${L('Dokończ', 'Продолжить', 'Continue')}</button><button type="button" class="bl-x sm" data-draft="drop" aria-label="${L('Odrzuć', 'Удалить', 'Discard')}">${ic('x', 14, 2.4)}</button></section>`;

// «Jak ostatnio»: the newest record of this kind for the animal(s) of the form
function enLast(f) {
  if (!f || f.edit || !['tdose', 'fed'].includes(f.kind)) return null;
  const names = new Set(tgt().map(a => key(a.name))); if (!names.size) return null;
  const ok = r => names.has(key(r.bird)) && (f.kind === 'fed' ? r.k === 'fed' && (r.f.food || r.f.fqty != null) : (r.k === 'tdose' || r.k === 'tstart') && r.f.drug);
  return D.rec.filter(ok).sort((a, b) => b.at - a.at)[0] || null;
}
const enLastLine = r => r.k === 'fed' ? [r.f.food, r.f.fqty != null ? r.f.fqty + ' ' + (r.f.fqu || 'g') : '', (r.f.fsup || []).length ? pick('fdsup', r.f.fsup) : ''].filter(Boolean).join(' · ')
  : [r.f.drug, r.f.dose, r.f.route ? medRouteLabel(r.f.route) : ''].filter(Boolean).join(' · ');
const EN_FILL = {fed: ['food', 'fsize', 'fqty', 'fqu', 'fstate', 'fsup', 'fhow'], tdose: ['drug', 'dose', 'route']};

function enApply() {
  const f = st.add, sh = document.querySelector('.bl-sheet .formbody');
  // 7) required
  if (f && sh && EN_REQ[f.kind]) for (const [sel, ok] of EN_REQ[f.kind]) {
    const el = sh.querySelector(sel), fld0 = el && el.closest('.bl-field'); if (!fld0) continue;
    if (!fld0.classList.contains('req')) fld0.classList.add('req');
    const miss = !!f.err && !ok(f); if (fld0.classList.contains('miss') !== miss) fld0.classList.toggle('miss', miss);
  }
  // 11) «Więcej opcji» in a new prescription
  if (f && sh && f.kind === 'tstart' && !f.edit && !sh.querySelector('.rxmore')) {
    const more = !!(f.rxMore || f.fv.from || String(f.fv.reason || '').trim());
    // the field itself; its frame only when the frame holds nothing else (so «Jak często … Ile dni» stays)
    const parts = [sh.querySelector('.rxfrom'), sh.querySelector('[data-in="fv.reason"]')].map(e => { const fl = e && e.closest('.bl-field'), s = fl && fl.closest('section.arrcard'); return s && s.children.length === 1 ? s : fl; }).filter(Boolean);
    if (parts.length && !more) {
      parts.forEach(p => { p.hidden = true; });
      const note = sh.querySelector('textarea[data-in="note"]'), at = note && (note.closest('section.arrcard') || note.closest('.bl-field'));
      const b = document.createElement('section'); b.className = 'rxmore';
      b.innerHTML = `<button type="button" class="morebtn" data-rxmore="1">${ic('plus', 16, 2.6)}${L('Więcej opcji', 'Больше настроек', 'More options')}<small>${L('pierwsze podanie, powód', 'первая подача, причина', 'first dose, reason')}</small></button>`;
      if (at && at.parentNode === sh) sh.insertBefore(b, at); else sh.appendChild(b);
    }
  }
  // 13) «Jak ostatnio»
  if (f && sh && !sh.querySelector('.lastsec')) { const r = enLast(f); if (r) {
    const chip = sh.querySelector(':scope > .bl-whochip'), b = document.createElement('section'); b.className = 'lastsec';
    b.innerHTML = `<button type="button" class="lastbtn" data-jak="${esc(r.id)}">${ic('repeat', 17)}<span><small>${L('Jak ostatnio', 'Как в прошлый раз', 'Same as last time')} · ${relDay(r.at)}</small><b>${esc(enLastLine(r))}</b></span></button>`;
    if (chip) chip.after(b); else sh.prepend(b);
  } }
  // 9) the draft offer, when no form is open
  const d = !st.add && enDraft();
  document.querySelectorAll('.drafttip').forEach(x => { if (!d) x.remove(); });
  if (d && !document.querySelector('.drafttip')) {
    const host = st.scr === 'now' && document.querySelector('.scroll');
    if (host) host.insertAdjacentHTML('afterbegin', enTip(d));
  }
}
new MutationObserver(() => { if (typeof st === 'undefined' || typeof me === 'undefined') return; enSave(); enApply(); }).observe(document.documentElement, {childList: true, subtree: true});
let EN_T = 0; document.addEventListener('input', () => { if (st.add) { clearTimeout(EN_T); EN_T = setTimeout(enSave, 250); } }); // after the app has stored the typed value
// the draft also in «Co zapisać?»
const _stepWhatEn = stepWhat;
stepWhat = function () { const h = _stepWhatEn(), d = enDraft(), f = F(); if (!d || !f || f.edit) return h; const i = h.indexOf('<label class="kwsearch">'); return i < 0 ? h : h.slice(0, i) + enTip(d) + h.slice(i); };

window.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-draft],[data-rxmore],[data-jak]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const d = b.dataset;
  if (d.draft === 'go') { const x = enDraft(); if (x) { st.add = Object.assign(x.add, {files: [], busy: 0, err: ''}); EN_LIVE = true; } return render(); }
  if (d.draft === 'drop') { try { localStorage.removeItem(EN_KEY()); } catch (_) {} if (st.add && st.add.step !== 'form') render(); else document.querySelectorAll('.drafttip').forEach(x => x.remove()); return; }
  if (d.rxmore) { const f = F(); if (f) { f.rxMore = 1; render(); } return; }
  if (d.jak) { const f = F(), r = D.rec.find(x => x.id === d.jak); if (!f || !r) return;
    for (const k of EN_FILL[f.kind === 'fed' ? 'fed' : 'tdose']) { if (r.f[k] != null) f.fv[k] = JSON.parse(JSON.stringify(r.f[k])); else delete f.fv[k]; }
    if (f.kind === 'tdose') delete f.fv.rx;
    toast(L('Wypełniono jak ostatnio', 'Заполнено как в прошлый раз', 'Filled in as last time')); render(); }
}, true);

// «Wypróżnienie»: the new fields in the title and the record card
const _recTitleEn = recTitle;
recTitle = function (r) { const t = _recTitleEn(r); return r.k === 'stool' && r.f.scons != null ? t + ': ' + pick('stcons', r.f.scons).toLowerCase() : t; };
const _recDetailsEn = recDetails;
recDetails = function (r) {
  const out = _recDetailsEn(r); if (r.k !== 'stool') return out;
  const P = (k, v) => v !== '' && v != null && out.push([k, v]);
  P(L('Konsystencja', 'Консистенция', 'Consistency'), r.f.scons != null ? pick('stcons', r.f.scons) : '');
  P(L('Domieszki', 'Примеси', 'Admixtures'), (r.f.smix || []).length ? pick('stmix', r.f.smix) : '');
  P(L('Kolor', 'Цвет', 'Colour'), r.f.scol != null ? pick('stcol', r.f.scol) : '');
  return out;
};
