// jsort.js — the journal's order within a day (owner, 20.12.2026): «Czas» (newest first, as before) or «Zwierzę / woliera»:
// a day's records grouped by the animal (or enclosure / department note) they belong to — the most recently active first,
// newest first inside — and every group of two or more in a light frame with the animal's name (tap → its card).
// The choice is remembered on the device (localStorage 'jsort'). Records shared by several animals stay as one row, a group of their own.
const jsSubject = row => {
  const r = row[0];
  if (row.length > 1) return {k: 'row:' + r.id};
  if (r.f.place) { const p = (D.pl || []).find(x => x.department === r.department && key(x.name) === key(r.f.place)); return {k: 'pl:' + r.department + ':' + key(r.f.place), name: r.f.place, pl: p && p.id}; }
  if (r.k === 'dept' || !r.bird || /^[—-]$/.test(r.bird)) return {k: 'dept:' + r.department, name: L('Wpisy działu', 'Записи отдела', 'Department notes')};
  const a = D.an.find(x => x.department === r.department && key(x.name) === key(r.bird));
  return {k: 'an:' + r.department + ':' + key(r.bird), name: a ? [anTitle(a), suffix(a)].filter(Boolean).join(' · ') : r.bird, an: a && a.id};
};
const jsRow = row => row.length === 1 ? recHTML(row[0]) : row[0].f.plan ? batchHTML(row) : sharedJournalHTML(row);
const _journalDaysJs = journalDays;
journalDays = function (rows) {
  if (!jsortOn) return _journalDaysJs.apply(this, arguments);
  let html = '';
  const days = [];
  for (const row of rows) { const k = dayKey(row[0].at); if (!days.length || days[days.length - 1].k !== k) days.push({k, at: row[0].at, rows: []}); days[days.length - 1].rows.push(row); }
  for (const d of days) {
    html += `<div class="bl-day log-day">${relDay(d.at)}</div>`;
    const groups = new Map();
    for (const row of d.rows) { const s = jsSubject(row); if (!groups.has(s.k)) groups.set(s.k, {s, rows: []}); groups.get(s.k).rows.push(row); }
    for (const {s, rows: gr} of groups.values()) {
      if (gr.length < 2) { html += jsRow(gr[0]); continue; }
      const open = s.an ? `data-ani="${esc(s.an)}"` : s.pl ? `data-plc="${esc(s.pl)}"` : '';
      html += `<section class="jgrp"><${open ? 'button' : 'div'} class="jgh" ${open}>${ic(s.pl ? 'home' : s.an ? 'bird' : 'list', 14)}<b>${esc(s.name || '')}</b><span>${gr.length}</span>${open ? ic('chev', 14) : ''}</${open ? 'button' : 'div'}>${gr.map(jsRow).join('')}</section>`;
    }
  }
  return html;
};
let jsortOn = false;
const _logsScreenJs = logsScreen;
logsScreen = function () {
  if (st.jsort == null) { try { st.jsort = localStorage.getItem('jsort') || 'time'; } catch (_) { st.jsort = 'time'; } }
  jsortOn = st.jsort === 'who';
  let h; try { h = _logsScreenJs.apply(this, arguments); } finally { jsortOn = false; }
  const seg = `<div class="jsort"><span>${L('Kolejność w dniu', 'Порядок в дне', 'Order within a day')}</span><div class="bl-seg two"><button data-jsort="time" aria-pressed="${st.jsort !== 'who'}">${ic('clock', 15)}${L('Czas', 'Время', 'Time')}</button><button data-jsort="who" aria-pressed="${st.jsort === 'who'}">${ic('bird', 15)}${L('Zwierzę / woliera', 'Животное / вольер', 'Animal / enclosure')}</button></div></div>`;
  const i = h.indexOf('class="bl-search"'), j = i < 0 ? -1 : h.indexOf('</label>', i);
  return j < 0 ? h : h.slice(0, j + 8) + seg + h.slice(j + 8);
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-jsort]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  st.jsort = b.dataset.jsort; try { localStorage.setItem('jsort', st.jsort); } catch (_) {}
  render();
}, true);
document.head.insertAdjacentHTML('beforeend', '<style>'
  + '.jsort{display:flex;align-items:center;gap:10px;margin:10px 0 2px;flex-wrap:wrap}.jsort>span{font:600 12.5px/1.2 var(--font-text);color:var(--muted)}.jsort .bl-seg{flex:1 1 260px;max-width:420px}.jsort .bl-seg button{display:inline-flex;align-items:center;justify-content:center;gap:6px}'
  + '.jgrp{border:1.5px solid color-mix(in srgb,var(--ink) 16%,transparent);border-radius:20px;padding:6px;display:flex;flex-direction:column;gap:6px}'
  + '.jgh{display:flex;align-items:center;gap:7px;padding:4px 8px 2px;background:none;border:0;color:var(--ink);font:inherit;text-align:left;min-height:32px;cursor:pointer}div.jgh{cursor:default}'
  + '.jgh b{font:700 14px/1.25 var(--font-text);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jgh span{font:600 12px/1 var(--font-text);color:var(--muted);background:color-mix(in srgb,var(--ink) 8%,transparent);border-radius:99px;padding:4px 8px}.jgh svg{color:var(--muted);flex:none}'
  + '</style>');
