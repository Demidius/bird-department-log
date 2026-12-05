// select.js — v2: long lists where only one item can be chosen become a drop-down (loads after expect.js).
// Works on the rendered screen: a row of chips with more single-choice options of one field than the site setting
// «Most buttons» (default 10), or with an option longer than «Longest button» (default 25 characters), (edit: data-eset; forms:
// data-fv + data-s; the animal switcher of the card edit; parents, «who carried», staff — those several-choice lists stay open)
// is shown as one field «chosen value ▾». Tap → the list opens with a search box
// (by words, without diacritics, every word must match); choosing an item closes it. Nothing changes in how values are
// saved — the original chips are clicked.
// Move form «Where to»: the places as the tree of the «Enclosures» tab (buildings with the most places first, everything
// folded at the start, arrows open the levels) with a search by name (results with their path). Each place: «N animals
// (species, …)» on one line — more than 5 species or no room → «…». The current place is shown but cannot be chosen.

// limits come from the site settings (settings.js LOOK_N); a row needs at least 2 options to become a list
const ddLim = () => { const v = typeof lookVal === 'function' ? lookVal() : {}; return {max: v.ddMax || 10, len: v.ddLen || 25}; };
let DD = {open: '', q: ''};
const ddNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l');
const ddSig = box => { const b = [...box.children].filter(x => x.tagName === 'BUTTON'), lim = ddLim(); if (b.length < 2 || b.length !== box.children.length) return '';
  if (b.length <= lim.max && !b.some(x => x.textContent.trim().length > lim.len)) return '';
  if (b.every(x => x.dataset.eset && x.dataset.eset === b[0].dataset.eset)) return 'e:' + b[0].dataset.eset;
  // form options: data-s or data-i; data-m="1" marks a multi-choice row (the list stays open, the field shows every chosen item)
  if (b.every(x => x.dataset.fv && x.dataset.fv === b[0].dataset.fv && (x.dataset.s != null || x.dataset.i != null) && x.dataset.pid == null && (x.dataset.m || '') === (b[0].dataset.m || ''))) return (b[0].dataset.m ? 'm:' : 'f:') + b[0].dataset.fv;
  // other rows of animals / people: the animal switcher in the card edit (one choice); parents, «who carried», staff (several)
  const has = k => b.every(x => x.dataset[k] != null), same = k => has(k) && b.every(x => x.dataset[k] === b[0].dataset[k]);
  if (has('edani')) return 'a:edani';
  for (const k of ['epar', 'kpar', 'mvby']) if (has(k)) return 'm:' + k;
  if (same('brd')) return 'm:brd-' + b[0].dataset.brd;
  if (same('fv') && has('pid')) return 'm:pid-' + b[0].dataset.fv;
  return ''; };
const ddFilter = (list, q) => { const w = ddNorm(q).split(/\s+/).filter(Boolean); let n = 0;
  for (const b of list.querySelectorAll(':scope > button')) { const ok = !w.length || w.every(x => ddNorm(b.textContent).includes(x)); b.hidden = !ok; if (ok) n++; }
  const e = list.parentNode.querySelector('.dd-none'); if (e) e.hidden = n > 0; };
const ddSearch = () => `<label class="bl-search dd-q">${ic('search', 18)}<input type="search" data-ddq="1" placeholder="${L('Szukaj…', 'Поиск…', 'Search…')}" autocomplete="off"></label>`;
function ddApply() {
  const root = document.getElementById('app'); if (!root) return;
  root.querySelectorAll('.bl-chips:not(.dd-list)').forEach(box => {
    if (box.dataset.ddw) return; // already wrapped by an earlier pass over the same render
    const sig = ddSig(box); if (!sig || box.closest('.dd')) return; box.dataset.ddw = 1;
    const chosen = [...box.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent.trim()), on = chosen.length, dis = [...box.children].every(b => b.disabled), open = DD.open === sig;
    const wrap = document.createElement('div'); wrap.className = 'dd' + (open ? ' open' : ''); wrap.dataset.dd = sig;
    wrap.innerHTML = `<button type="button" class="dd-btn" data-ddt="1" ${dis ? 'disabled' : ''} aria-expanded="${open}"><span class="${on ? '' : 'dd-ph'}">${on ? esc(chosen.join(', ')) : L('Wybierz…', 'Выбрать…', 'Choose…')}</span>${ic('chev', 18, 2.4)}</button>`
      + (open ? `<div class="dd-panel">${ddSearch()}<p class="dd-none" hidden>${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p></div>` : '');
    box.parentNode.insertBefore(wrap, box);
    if (open) { box.classList.add('dd-list'); wrap.querySelector('.dd-panel').appendChild(box); const i = wrap.querySelector('[data-ddq]'); i.value = DD.q; ddFilter(box, DD.q);
      if (DD.focus) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } const s = box.querySelector('[aria-pressed="true"]'); if (s && !DD.q) s.scrollIntoView({block: 'nearest'}); }
    else box.hidden = true;
  });
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); queueMicrotask(ddApply); }; });
// on window, so it runs before the click handlers of other modules on document (they may stop the event)
window.addEventListener('click', e => {
  const t = e.target.closest('[data-ddt]');
  if (t) { e.preventDefault(); e.stopImmediatePropagation(); const sig = t.closest('.dd').dataset.dd; DD = DD.open === sig ? {open: '', q: ''} : {open: sig, q: '', focus: !matchMedia('(pointer: coarse)').matches}; return render(); }
  const item = e.target.closest('.dd-list > button');
  if (item) { if (!String(DD.open).startsWith('m:')) DD = {open: '', q: ''}; else DD.focus = false; return; } // the original handler saves it; a single choice closes the list, a multi-choice one stays open
}, true);
document.addEventListener('input', e => {
  const i = e.target; if (!i.matches || !i.matches('[data-ddq]')) return;
  DD.q = i.value; DD.focus = true; const l = i.closest('.dd').querySelector('.dd-list'); if (l) ddFilter(l, i.value);
});
document.head.insertAdjacentHTML('beforeend', '<style>.bl-chips[hidden]{display:none}.dd{display:flex;flex-direction:column;gap:8px}.dd-btn{display:flex;align-items:center;gap:8px;width:100%;min-height:50px;padding:0 14px;border-radius:14px;border:1.5px solid var(--ctl-line);background:var(--card);color:var(--ink);font:600 15px/1.25 var(--font-text);text-align:left;cursor:pointer}'
  + '.dd-btn span{flex:1;min-width:0}.dd-btn .dd-ph{color:var(--muted);font-weight:500}.dd-btn svg{flex:none;color:var(--muted);transform:rotate(90deg);transition:transform .15s}.dd.open .dd-btn svg{transform:rotate(-90deg)}.dd-btn[disabled]{opacity:.55;cursor:default}'
  + '.dd-panel{display:flex;flex-direction:column;gap:8px;padding:8px;border-radius:16px;background:var(--soft)}.dd-q{margin:0}.dd-panel .dd-list{display:flex;flex-direction:column;flex-wrap:nowrap;gap:4px;max-height:300px;overflow:auto;overscroll-behavior:contain}'
  + '.dd-list>.bl-chip{justify-content:flex-start;width:100%;border-radius:12px;text-align:left}.dd-list>.bl-chip[hidden]{display:none}.dd-none{margin:4px 6px;color:var(--muted);font:500 13.5px/1.3 var(--font-text)}</style>');

/* move form: «Where to» as the enclosure tree with search */
const pkInfo = p => { const n = anOfPlace(p), sps = [...new Set(n.map(a => anTitle(a)))], k = plKids(p.id).length;
  return `${k ? `${k} ${L('miejsc', 'мест', 'places')} · ` : ''}${n.length} ${L('zwierząt', 'животных', 'animals')}${sps.length ? ` (${sps.slice(0, 5).join(', ')}${sps.length > 5 ? ', …' : ''})` : ''}`; };
const pkDesc = p => plDesc(p.id).length;
const pkRoots = () => plKids(null).sort((a, b) => pkDesc(b) - pkDesc(a) || (a.kind === 'building' ? -1 : 0) - (b.kind === 'building' ? -1 : 0) || plName(a).localeCompare(plName(b), undefined, {numeric: true}));
const pkPath = p => { const out = []; let x = plById(p.parent_id), i = 0; while (x && i++ < 50) { out.unshift(plName(x)); x = plById(x.parent_id); } return out.join(' › '); };
// the arrival form shows only the places of the department chosen for the new card
const pkDept = () => { const f = F(); return f && f.kind === 'arrive' && !f.edit ? (visibleDepartments().length > 1 ? f.department : visibleDepartments()[0]) : ''; };
function pkRow(p, d, from, mv, path) {
  if (tgt().some(a => a.department && a.department !== p.department)) return '';
  const dep = pkDept(); if (dep && p.department !== dep) return '';
  const kids = plKids(p.id), open = (mv.pko || []).includes(p.id), cur = from.some(n => key(n) === key(p.name)), sel = mv.to && key(mv.to) === key(p.name);
  const tg = kids.length && d >= 0 ? `<button type="button" class="tgl" data-pkfold="${p.id}" aria-expanded="${open}">${ic('chev', 18)}</button>` : d >= 0 ? '<span class="tgl"></span>' : '';
  const row = `<div class="trow pkrow ${cur ? 'cur' : ''} ${sel ? 'sel' : ''}" style="--d:${Math.max(d, 0)}">${tg}<button type="button" class="bl-who" ${cur ? 'disabled' : `data-mvto="${esc(p.name)}"`}><span class="bl-av">${ic(p.kind === 'building' ? 'building' : 'home', 18)}</span><span><b>${esc(plName(p))}${cur ? ` <em class="pkcur">${L('aktualne miejsce', 'текущее место', 'current place')}</em>` : ''}</b>${path ? `<small class="pkpath">${esc(path)}</small>` : ''}<small class="pkinfo">${esc(pkInfo(p))}</small></span></button></div>`;
  return row + (d >= 0 && open ? kids.map(k => pkRow(k, d + 1, from, mv)).join('') : '');
}
function pkTree(mv, from) {
  const q = ddNorm(mv.pkq || '').split(/\s+/).filter(Boolean);
  const all = D.pl.filter(p => p.active !== false);
  const body = q.length ? all.filter(p => q.every(w => ddNorm(plName(p) + ' ' + p.name + ' ' + (p.names || []).map(n => n.v).join(' ')).includes(w)))
      .sort((a, b) => plName(a).localeCompare(plName(b), undefined, {numeric: true})).map(p => pkRow(p, -1, from, mv, pkPath(p))).join('')
    : pkRoots().map(p => pkRow(p, 0, from, mv)).join('');
  return `<div class="pltree"><label class="bl-search dd-q">${ic('search', 18)}<input type="search" data-pkq="1" value="${esc(mv.pkq || '')}" placeholder="${L('Szukaj miejsca…', 'Поиск места…', 'Search a place…')}" autocomplete="off"></label>
  <div class="tree pkt">${body || `<p class="dd-none">${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p>`}</div></div>`;
}
/* Any single place field (animal «Place», place «Part of»): the same folded tree behind a closed drop-down.
   o = {id, attr (data-eset key), val (current value), value: p => stored value, ok: p => allowed, ro, none (label of an empty choice)} */
function placePick(o) {
  const s = st.pp && st.pp.id === o.id ? st.pp : null, cur = o.val ? D.pl.find(p => o.value(p) === o.val) : null;
  const shown = cur ? esc(plName(cur)) + (pkPath(cur) ? `<small>${esc(pkPath(cur))}</small>` : '') : o.none && !o.val ? esc(o.none) : L('Wybierz…', 'Выбрать…', 'Choose…');
  const btn = `<div class="dd arrto ${s ? 'open' : ''}"><button type="button" class="dd-btn" data-ppopen="${esc(o.id)}" aria-expanded="${!!s}" ${o.ro ? 'disabled' : ''}><span class="${cur || (o.none && !o.val) ? '' : 'dd-ph'}">${shown}</span>${ic('chev', 18, 2.4)}</button></div>`;
  if (!s || o.ro) return btn;
  if (!s.fold) { s.fold = []; let x = cur && plById(cur.parent_id), i = 0; while (x && i++ < 50) { s.fold.push(x.id); x = plById(x.parent_id); } }
  const pick = (val, label, sub, icon, d, tg, selected) => `<div class="trow pkrow ${selected ? 'sel' : ''}" style="--d:${Math.max(d, 0)}">${tg}<button type="button" class="bl-who" data-ppick="1" data-eset="${o.attr}" data-s="${esc(val)}"><span class="bl-av">${ic(icon, 18)}</span><span><b>${esc(label)}</b>${sub}</span></button></div>`;
  const row = (p, d, path) => {
    if (!o.ok(p)) return '';
    const kids = plKids(p.id).filter(o.ok), open = s.fold.includes(p.id);
    const tg = d < 0 ? '' : kids.length ? `<button type="button" class="tgl" data-ppfold="${p.id}" aria-expanded="${open}">${ic('chev', 18)}</button>` : '<span class="tgl"></span>';
    const sub = (path ? `<small class="pkpath">${esc(path)}</small>` : '') + `<small class="pkinfo">${esc(pkInfo(p))}</small>`;
    return pick(o.value(p), plName(p), sub, p.kind === 'building' ? 'building' : 'home', d, tg, cur && cur.id === p.id) + (d >= 0 && open ? kids.map(k => row(k, d + 1)).join('') : '');
  };
  const q = ddNorm(s.q || '').split(/\s+/).filter(Boolean);
  const body = q.length ? D.pl.filter(p => o.ok(p) && q.every(w => ddNorm(plName(p) + ' ' + p.name + ' ' + (p.names || []).map(n => n.v).join(' ')).includes(w)))
      .sort((a, b) => plName(a).localeCompare(plName(b), undefined, {numeric: true})).map(p => row(p, -1, pkPath(p))).join('')
    : (o.none ? pick('', o.none, '', 'x', 0, '<span class="tgl"></span>', !o.val) : '') + pkRoots().map(p => row(p, 0)).join('');
  return btn + `<div class="pltree"><label class="bl-search dd-q">${ic('search', 18)}<input type="search" data-ppq="1" value="${esc(s.q || '')}" placeholder="${L('Szukaj miejsca…', 'Поиск места…', 'Search a place…')}" autocomplete="off"></label>
  <div class="tree pkt">${body || `<p class="dd-none">${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p>`}</div></div>`;
}
document.addEventListener('click', e => {
  const open = e.target.closest('[data-ppopen]'), fold = e.target.closest('[data-ppfold]'), pick = e.target.closest('[data-ppick]');
  if (pick) { st.pp = null; return; } // the main handler stores the value (data-eset) and renders
  if (!open && !fold) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (open) st.pp = st.pp && st.pp.id === open.dataset.ppopen ? null : {id: open.dataset.ppopen, q: ''};
  else if (st.pp) { const id = fold.dataset.ppfold, o = st.pp.fold || []; st.pp.fold = o.includes(id) ? o.filter(x => x !== id) : o.concat(id); }
  render();
}, true);
let ppT = 0;
document.addEventListener('input', e => { if (!e.target.matches || !e.target.matches('[data-ppq]') || !st.pp) return; st.pp.q = e.target.value;
  clearTimeout(ppT); ppT = setTimeout(() => { const pos = e.target.selectionStart; render(); const i = document.querySelector('[data-ppq]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }, 120); });
const _moveFormPk = moveForm;
moveForm = function () {
  const h = _moveFormPk(), f = F(); if (!f || !f.mv || !f.mv.open) return h;
  const a = h.indexOf('<div class="plpick">'); if (a < 0) return h;
  const b = h.indexOf('</div>', a) + 6, from = [...new Set(tgt().map(anEncl))];
  return h.slice(0, a) + pkTree(f.mv, from) + h.slice(b);
};
document.addEventListener('click', e => {
  const t = e.target.closest('[data-pkfold]'); if (!t) return; e.preventDefault(); e.stopImmediatePropagation();
  const f = F(); if (!f || !f.mv) return; const id = t.dataset.pkfold, o = f.mv.pko || [];
  f.mv.pko = o.includes(id) ? o.filter(x => x !== id) : o.concat(id); render();
}, true);
document.addEventListener('click', e => { if (e.target.closest('[data-mvopen], [data-mvto]')) { const f = F(); if (f && f.mv) f.mv.pkq = ''; } }, true);
let pkT = 0;
document.addEventListener('input', e => { if (!e.target.matches || !e.target.matches('[data-pkq]')) return; const f = F(); if (!f || !f.mv) return; f.mv.pkq = e.target.value;
  clearTimeout(pkT); pkT = setTimeout(() => { const pos = e.target.selectionStart; render(); const i = document.querySelector('[data-pkq]'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (x) {} } }, 120); });
document.head.insertAdjacentHTML('beforeend', '<style>.pltree{display:flex;flex-direction:column;gap:8px;padding:10px;border-radius:18px;background:var(--soft);box-shadow:inset 0 0 0 1px var(--line)}.pltree .bl-search,.pltree .bl-av:not(.photo){background:var(--card)}.pkt{max-height:60vh;overflow:auto;overscroll-behavior:contain}'
  + '.pkrow .bl-who{min-width:0}.pkrow .bl-who>span:last-child{min-width:0;flex:1}.pkrow small{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.pkpath{color:var(--muted)}.pkrow.cur .bl-who{opacity:.6;cursor:default}.pkcur{font:600 11.5px/1 var(--font-text);font-style:normal;color:var(--muted)}'
  + '.pkrow.sel .bl-who{box-shadow:0 0 0 2px var(--accent)}</style>');
