// jsort.js — the journal's order within a day (owner, 20.12.2026): «Czas» (newest first, as before) or «Zwierzę / woliera»:
// a day's records grouped by the animal (or enclosure / department note) they belong to — the most recently active first,
// newest first inside — every animal's / enclosure's records (even a single one) under a heading with its name and count (tap → its card), no frame.
// The day's heading stays at the top of the journal while scrolling and is replaced by the next day's (sticky .log-day).
// The choice is remembered on the device (localStorage 'jsort'). Records shared by several animals stay as one row, a group of their own.
const jsSubject = row => {
  const r = row[0];
  if (row.length > 1) {
    // one record for several animals: its own heading, so it does not look like the previous animal's (owner, 20.12.2026)
    const n = new Set(row.map(x => key(x.bird))).size, sp = [...new Set(row.map(x => spName(spBy(x.sp))))];
    return {k: 'row:' + r.id, multi: n, name: L('Kilka zwierząt', 'Несколько животных', 'Several animals') + ' · ' + sp.slice(0, 2).join(', ') + (sp.length > 2 ? ' +' + (sp.length - 2) : '')};
  }
  if (r.f.place) { const p = (D.pl || []).find(x => x.department === r.department && key(x.name) === key(r.f.place)); return {k: 'pl:' + r.department + ':' + key(r.f.place), name: r.f.place, pl: p && p.id}; }
  if (r.k === 'dept' || !r.bird || /^[—-]$/.test(r.bird)) return {k: 'dept:' + r.department, name: L('Wpisy działu', 'Записи отдела', 'Department notes')};
  const a = D.an.find(x => x.department === r.department && key(x.name) === key(r.bird));
  return {k: 'an:' + r.department + ':' + key(r.bird), name: a ? [anTitle(a), suffix(a)].filter(Boolean).join(' · ') : r.bird, an: a && a.id};
};
const jsRow = row => row.length === 1 ? recHTML(row[0]) : row[0].f.plan ? batchHTML(row) : sharedJournalHTML(row);
const _journalDaysJs = journalDays;
journalDays = function (rows) {
  if (!jsortOn && !jsDaysOn) return _journalDaysJs.apply(this, arguments);
  // each day in a section of its own, so its sticky heading leaves with the day's last record
  let html = '';
  const days = [];
  for (const row of rows) { const k = dayKey(row[0].at); if (!days.length || days[days.length - 1].k !== k) days.push({k, at: row[0].at, rows: []}); days[days.length - 1].rows.push(row); }
  for (const d of days) {
    html += `<section class="jday"><div class="bl-day log-day"><span class="jdl">${relDay(d.at)}</span></div>`;
    if (!jsortOn) { html += d.rows.map(jsRow).join('') + '</section>'; continue; }
    const groups = new Map();
    for (const row of d.rows) { const s = jsSubject(row); if (!groups.has(s.k)) groups.set(s.k, {s, rows: []}); groups.get(s.k).rows.push(row); }
    for (const {s, rows: gr} of groups.values()) {
      const open = s.an ? `data-ani="${esc(s.an)}"` : s.pl ? `data-plc="${esc(s.pl)}"` : '', tag = open ? 'button' : 'div';
      html += `<section class="jgrp"><${tag} class="jgh" ${open}>${ic(s.pl ? 'home' : s.an ? 'bird' : s.multi ? 'grid' : 'list', 14)}<b>${esc(s.name || '')}</b><span>${s.multi ? esc(nAnimals(s.multi)) : gr.length}</span>${open ? ic('chev', 14) : ''}</${tag}>${gr.map(jsRow).join('')}</section>`;
    }
    html += '</section>';
  }
  return html;
};
let jsortOn = false, jsDaysOn = false;
const _logsScreenJs = logsScreen;
logsScreen = function () {
  if (st.jsort == null) { try { st.jsort = localStorage.getItem('jsort') || 'time'; } catch (_) { st.jsort = 'time'; } }
  jsortOn = st.jsort === 'who'; jsDaysOn = true;
  let h; try { h = _logsScreenJs.apply(this, arguments); } finally { jsortOn = false; jsDaysOn = false; }
  // one line with the search (owner: «too much space»): two icon buttons at its right
  const t1 = L('Kolejność w dniu: czas', 'Порядок в дне: по времени', 'Order within a day: time'), t2 = L('Kolejność w dniu: zwierzę / woliera', 'Порядок в дне: по животному / вольеру', 'Order within a day: animal / enclosure');
  const seg = `<div class="bl-seg two jsort" role="group" aria-label="${L('Kolejność w dniu', 'Порядок в дне', 'Order within a day')}"><button data-jsort="time" aria-pressed="${st.jsort !== 'who'}" title="${esc(t1)}" aria-label="${esc(t1)}">${ic('clock', 18)}</button><button data-jsort="who" aria-pressed="${st.jsort === 'who'}" title="${esc(t2)}" aria-label="${esc(t2)}">${ic('bird', 18)}</button></div>`;
  // the category chips: icons only when the names do not fit one line (phone, a narrow pane on a tablet / computer);
  // the name stays as a tooltip / for screen readers (owner: they ran past the screen's edge, then wrapped to two lines)
  h = h.replace(/<button class="bl-chip([^"]*)" data-flt="([^"]+)" aria-pressed="(true|false)">([\s\S]*?)<\/button>/g, (m, c, f, pr, inner) => {
    const name = inner.replace(/<svg[\s\S]*?<\/svg>/g, '').trim(), icon = /<svg/.test(inner) ? inner.match(/<svg[\s\S]*?<\/svg>/)[0] : ic('list', 15);
    return `<button class="bl-chip jflt${c}" data-flt="${f}" aria-pressed="${pr}" title="${name}" aria-label="${name}">${icon}<span class="jfn">${name}</span></button>`;
  });
  const i = h.indexOf('<label class="bl-search"'), j = i < 0 ? -1 : h.indexOf('</label>', i);
  return j < 0 ? h : h.slice(0, i) + '<div class="jsrow">' + h.slice(i, j + 8) + seg + '</div>' + h.slice(j + 8);
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-jsort]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  st.jsort = b.dataset.jsort; try { localStorage.setItem('jsort', st.jsort); } catch (_) {}
  render();
}, true);
document.head.insertAdjacentHTML('beforeend', '<style>'
  + '.chiprow.jicons .bl-chips{display:flex;flex-wrap:nowrap;gap:6px;width:100%}.chiprow.jicons .bl-chips .jflt.bl-chip{flex:1 1 0;min-width:0;max-width:none;justify-content:center;padding:0;min-height:40px}.chiprow.jicons .jfn{display:none}.chiprow.jicons .jflt svg{width:19px;height:19px}'
  + '.jsrow{display:flex;align-items:stretch;gap:8px}.jsrow>.bl-search{flex:1;min-width:0}.jsort.bl-seg{flex:none;width:auto;display:flex;padding:3px}.jsort.bl-seg button{width:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;padding:0}'
  + '.jgrp{display:flex;flex-direction:column;gap:6px}.jday>*+.jgrp{margin-top:8px}.jgrp+*:not(.jgrp){margin-top:8px}'
  + '.jgh{display:flex;align-items:center;gap:7px;padding:4px 8px 0;background:none;border:0;color:var(--ink);font:inherit;text-align:left;min-height:30px;cursor:pointer}div.jgh{cursor:default}'
  + '.jgh b{font:700 14px/1.25 var(--font-text);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jgh span{font:600 12px/1 var(--font-text);color:var(--muted);background:color-mix(in srgb,var(--ink) 8%,transparent);border-radius:99px;padding:4px 8px}.jgh svg{color:var(--muted);flex:none}'
  + '.jday{display:flex;flex-direction:column;gap:inherit}.jday+.jday{margin-top:10px}'
  + '.jday>.bl-day.log-day{position:sticky;top:calc(-1 * var(--jpt,0px));z-index:4;margin:0 -4px;padding:2px 8px 8px;background:var(--bg)}.chiprow:has(.jflt){padding-bottom:4px}.jsrow{margin-top:6px}'
  + '.jday>.log-day .jdl{display:inline-block;opacity:var(--jo,1);transform:translateY(calc((1 - var(--jo,1)) * -8px))}.jday>.log-day::after{opacity:var(--jo,1)}'
  + '</style>');
// after every render (and on resize): names first; icons only if the chips need more than one line
function jsFit() {
  const row = [...document.querySelectorAll('.chiprow')].find(r => r.querySelector('.jflt')); if (!row) return;
  row.classList.remove('jicons');
  const cs = row.querySelector('.bl-chips'), bs = [...cs.querySelectorAll('.jflt')];
  const over = cs.scrollWidth > cs.clientWidth + 1 || bs.some(b => b.offsetTop !== bs[0].offsetTop) || bs.some(b => b.getBoundingClientRect().right > row.getBoundingClientRect().right + 1);
  if (over) row.classList.add('jicons');
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { const o = _r.apply(this, arguments); jsFit(); return o; }; });
addEventListener('resize', () => requestAnimationFrame(jsFit));
// the sticky day heading hugs the filter row (the scroll pane's own top padding is cancelled: --jpt) and, as the next day's
// heading pushes it out, its label and line fade and slide up — one heading replacing the other (owner, 20.12.2026)
function jsStick(sc) {
  const hs = [...sc.querySelectorAll('.jday>.log-day')]; if (!hs.length) return;
  const top = sc.getBoundingClientRect().top + parseFloat(getComputedStyle(sc).paddingTop || 0) - parseFloat(sc.style.getPropertyValue('--jpt') || 0);
  hs.forEach((h, i) => {
    const n = hs[i + 1], H = h.offsetHeight; let o = 1;
    if (n) { const d = n.getBoundingClientRect().top - top; if (d < H * 1.8) o = Math.max(0, Math.min(1, (d - H * 0.3) / (H * 1.5))); }
    h.style.setProperty('--jo', o.toFixed(3));
  });
}
function jsScrollPane() { const h = document.querySelector('.jday'); let s = h && h.parentElement; while (s && s !== document.body && !/(auto|scroll)/.test(getComputedStyle(s).overflowY)) s = s.parentElement; return s && s !== document.body ? s : null; }
function jsStickInit() { const s = jsScrollPane(); if (!s) return; s.style.setProperty('--jpt', getComputedStyle(s).paddingTop); jsStick(s); }
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { const o = _r.apply(this, arguments); jsStickInit(); return o; }; });
document.addEventListener('scroll', e => { const t = e.target; if (t && t.querySelector && t.querySelector(':scope .jday')) requestAnimationFrame(() => jsStick(t)); }, true);
