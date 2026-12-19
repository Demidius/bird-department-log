// charts.js — the owner's request (19.12.2026): a chart on a card shows the last month; «Rozwiń» (or «Wszystkie …: N» under it)
// opens the chart in a full sheet:
//   • range — quick chips (7 dni / Miesiąc / 3 mies. / Rok / Wszystko) or own dates «Od» – «Do» (typing a date switches to them);
//   • summary tiles for the range; a larger chart with a crosshair and a tooltip (the nearest reading by time);
//   • settings — weight: unit (Auto / g / kg), «Skala od zera»; both: «Linia średniej»; kept per user and chart type
//     (localStorage «zoo-chart-<w|t>-<user>»); the range is not kept — every sheet opens on the last month;
//   • every reading of the range in a table, newest first (date, hour, value, change from the reading before); a row opens its record;
//   • «Dodaj ważenie» / «Podaj temperaturę» and «Gotowe».
// Two charts use it: «Wykres masy» on the animal card (weightchart.js) and «Temperatura» on the place card (temp.js).
// State: st.chart = {k: 'w' | 't', id, per: 7 | 30 | 90 | 365 | 0 | 'c', from, to}; a navigation (go with scr) closes it.
BirdLog.icons.expand = '<path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/>';
const CH_MONTH = 30;
// the card: the last 30 days on a fixed time axis; fewer than 2 readings there → the last two (axis from the first of them)
function chMonth(pts) {
  const x0 = today0() - (CH_MONTH - 1) * DAY, x1 = Math.max(today0() + DAY - 1, pts.length ? pts[pts.length - 1].at : 0), m = pts.filter(p => p.at >= x0);
  if (m.length >= 2 || pts.length < 2) return {pts: m.length ? m : pts.slice(-1), x0, x1, month: true};
  const l2 = pts.slice(-2); return {pts: l2, x0: l2[0].at, x1, month: false};
}
const CH_PER = () => [[7, L('7 dni', '7 дней', '7 days')], [30, L('Miesiąc', 'Месяц', 'Month')], [90, L('3 mies.', '3 мес.', '3 mo.')], [365, L('Rok', 'Год', 'Year')], [0, L('Wszystko', 'Всё', 'All')]];
const chOptKey = k => 'zoo-chart-' + k + '-' + (typeof me !== 'undefined' ? me : '');
const chOpt = k => { try { return Object.assign({unit: 'auto', zero: false, avg: false}, JSON.parse(store.get(chOptKey(k)) || '{}')); } catch (_) { return {unit: 'auto', zero: false, avg: false}; } };
const chSetOpt = (k, o) => store.set(chOptKey(k), JSON.stringify(o));
const CH_SRC = {
  w: {
    of: id => anById(id), name: a => anLine(a),
    title: () => L('Wykres masy', 'График веса', 'Weight chart'), icon: 'scale', g: 'g-health',
    pts: a => wcPoints(a).map(p => ({at: p.at, v: p.g, r: p.r})),
    big: (all, o) => o.unit === 'kg' ? true : o.unit === 'g' ? false : Math.max(...all.map(p => p.v)) >= 2000,
    fmt: (v, big) => wcFmtW(v, big), dfmt: (d, big) => wcFmtD(d, big),
    axis: (v, big) => wcFmtW(v, big),
    count: L('Ważenia', 'Взвешивания', 'Weighings'),
    add: x => canWrite() && x.status !== 'out' ? `<button class="bl-btn wg-new" data-wg-new="${esc(x.id)}">${ic('plus', 17)}${L('Dodaj ważenie', 'Добавить взвешивание', 'Add weighing')}</button>` : '',
    area: true,
  },
  t: {
    of: id => plById(id), name: p => p.name,
    title: () => L('Temperatura', 'Температура', 'Temperature'), icon: 'therm', g: 'g-keep',
    pts: p => tempRecs(p).map(r => ({at: r.at, v: r.f.t, r})),
    big: () => false, fmt: v => tFmt(v),
    dfmt: d => (d > 0 ? '+' : d < 0 ? '−' : '±') + (Math.round(Math.abs(d) * 10) / 10).toLocaleString(LOC(), {maximumFractionDigits: 1}) + ' °C',
    axis: v => (Math.round(v * 10) / 10).toLocaleString(LOC()) + '°',
    count: L('Pomiary', 'Замеры', 'Readings'),
    add: p => canWrite() ? `<button class="bl-btn" data-tadd="${esc(p.id)}">${ic('plus', 17)}${L('Podaj temperaturę', 'Указать температуру', 'Record temperature')}</button>` : '',
    area: false,
  },
};
function chRange(c, all) {
  const end = today0() + DAY - 1;
  if (c.per === 'c') { let a = pDay(c.from), b = pDay(c.to); if (!Number.isFinite(a)) a = all.length ? midnight(all[0].at) : today0(); if (!Number.isFinite(b)) b = today0(); if (a > b) [a, b] = [b, a]; return [a, b + DAY - 1]; }
  if (c.per) return [today0() - (c.per - 1) * DAY, Math.max(end, all.length ? all[all.length - 1].at : 0)];
  return [all.length ? midnight(all[0].at) : today0(), Math.max(end, all.length ? all[all.length - 1].at : 0)];
}
// drawn for the width it gets: a phone keeps the labels readable (the svg is scaled to the sheet's width)
let CW = 640, CHH = 260; const CP = {l: 64, r: 14, t: 14, b: 30};
const chDim = () => { const n = innerWidth < 560; CW = n ? 380 : 640; CHH = n ? 250 : 260; CP.l = n ? 56 : 64; };
function chGeom(pts, x0, x1, o) {
  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v));
  const pad = Math.max((hi - lo) * 0.12, Math.abs(hi) * 0.02, 0.5); lo -= pad; hi += pad;
  if (o.zero && lo > 0) lo = 0;
  const xs = Math.max(x1 - x0, 1);
  return {lo, hi, X: t => CP.l + (t - x0) / xs * (CW - CP.l - CP.r), Y: v => CP.t + (hi - v) / (hi - lo) * (CHH - CP.t - CP.b)};
}
function chSvg(src, pts, x0, x1, o, big) {
  if (!pts.length) return `<p class="empty">${L('W tym okresie brak pomiarów', 'За этот период замеров нет', 'No readings in this period')}</p>`;
  const g = chGeom(pts, x0, x1, o);
  const ys = [0, 0.25, 0.5, 0.75, 1].map(k => g.lo + (g.hi - g.lo) * k).map(v => `<line class="chg" x1="${CP.l}" x2="${CW - CP.r}" y1="${g.Y(v).toFixed(1)}" y2="${g.Y(v).toFixed(1)}"/><text x="${CP.l - 8}" y="${(g.Y(v) + 4).toFixed(1)}" text-anchor="end">${esc(src.axis(v, big))}</text>`).join('');
  const xs = (CW < 500 ? [0, 0.5, 1] : [0, 1 / 3, 2 / 3, 1]).map((k, i) => { const t = x0 + (x1 - x0) * k; return `<text x="${g.X(t).toFixed(1)}" y="${CHH - 8}" text-anchor="${i === 0 ? 'start' : k === 1 ? 'end' : 'middle'}">${esc(fDate(t))}</text>`; }).join('');
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${g.X(p.at).toFixed(1)} ${g.Y(p.v).toFixed(1)}`).join(' ');
  const area = src.area && pts.length > 1 ? `<path class="cha" d="${line} L${g.X(pts[pts.length - 1].at).toFixed(1)} ${CHH - CP.b} L${g.X(pts[0].at).toFixed(1)} ${CHH - CP.b} Z"/>` : '';
  const avg = pts.reduce((s, p) => s + p.v, 0) / pts.length;
  const avgl = o.avg ? `<line class="chavg" x1="${CP.l}" x2="${CW - CP.r}" y1="${g.Y(avg).toFixed(1)}" y2="${g.Y(avg).toFixed(1)}"/><text class="chavgt" x="${CP.l + 6}" y="${(g.Y(avg) - 6).toFixed(1)}">⌀ ${esc(src.fmt(avg, big))}</text>` : '';
  const dots = pts.map((p, i) => `<circle class="chd${i === pts.length - 1 ? ' last' : ''}" cx="${g.X(p.at).toFixed(1)}" cy="${g.Y(p.v).toFixed(1)}" r="${pts.length > 60 ? 2.5 : 4}"/>`).join('');
  return `<svg class="chsvg" viewBox="0 0 ${CW} ${CHH}" role="img" aria-label="${esc(src.title())}" data-chsvg="1">${ys}${xs}${area}${avgl}${pts.length > 1 ? `<path class="chl" d="${line}"/>` : ''}${dots}<line class="chx" x1="0" x2="0" y1="${CP.t}" y2="${CHH - CP.b}" visibility="hidden"/><rect class="chhit" x="${CP.l}" y="0" width="${CW - CP.l - CP.r}" height="${CHH - CP.b}"/></svg><div class="chtip" hidden></div>`;
}
function chSheet() {
  const c = st.chart, src = c && CH_SRC[c.k], x = src && src.of(c.id); if (!x) return ''; chDim();
  const all = src.pts(x), o = chOpt(c.k), big = all.length ? src.big(all, o) : false;
  const [x0, x1] = chRange(c, all), pts = all.filter(p => p.at >= x0 && p.at <= x1);
  const per = CH_PER().map(([d, t]) => `<button type="button" class="bl-chip phrase" data-chper="${d}" aria-pressed="${c.per === d}">${t}</button>`).join('');
  const dates = `<div class="chdates"><label><span>${L('Od', 'С', 'From')}</span><input type="date" class="inp" data-chd="from" value="${ymd(x0)}" max="${ymd(x1)}"></label><label><span>${L('Do', 'По', 'To')}</span><input type="date" class="inp" data-chd="to" value="${ymd(x1)}" min="${ymd(x0)}"></label></div>`;
  let tiles = '';
  if (src.tiles) tiles = src.tiles(x, pts, all);
  else if (pts.length) {
    const vs = pts.map(p => p.v), first = pts[0], last = pts[pts.length - 1], days = (last.at - first.at) / DAY;
    tiles = c.k === 'w'
      ? [[L('Teraz', 'Сейчас', 'Now'), src.fmt(last.v, big), fDay(last.at)],
         [L('Zmiana', 'Изменение', 'Change'), pts.length > 1 ? src.dfmt(last.v - first.v, big) : '—', pts.length > 1 && days >= 0.5 ? src.dfmt((last.v - first.v) / days, big) + '/' + L('dzień', 'день', 'day') : ''],
         [L('Min', 'Мин', 'Min'), src.fmt(Math.min(...vs), big), ''], [L('Maks', 'Макс', 'Max'), src.fmt(Math.max(...vs), big), '']]
      : [[L('Średnio', 'Среднее', 'Average'), src.fmt(vs.reduce((s, v) => s + v, 0) / vs.length), ''], [L('Min', 'Мин', 'Min'), src.fmt(Math.min(...vs)), ''], [L('Maks', 'Макс', 'Max'), src.fmt(Math.max(...vs)), ''], [src.count, String(pts.length), '']];
    tiles = `<div class="chtiles">${tiles.map(([a, b, s]) => `<div><span>${a}</span><b>${esc(b)}</b>${s ? `<small>${esc(s)}</small>` : ''}</div>`).join('')}</div>`;
  }
  const seg = (k, list, cur) => `<div class="bl-seg chseg">${list.map(([v, t]) => `<button type="button" data-chopt="${k}" data-v="${v}" aria-pressed="${cur === v}">${t}</button>`).join('')}</div>`;
  const tog = (k, t, on) => `<button type="button" class="chtog" role="switch" aria-checked="${on}" data-chopt="${k}" data-v="${on ? '0' : '1'}"><span>${t}</span><i></i></button>`;
  const sets = src.sets ? src.sets(x, o, all, tog) : `${c.k === 'w' ? `<div class="chset"><span>${L('Jednostka', 'Единица', 'Unit')}</span>${seg('unit', [['auto', 'Auto'], ['g', 'g'], ['kg', 'kg']], o.unit)}</div>${tog('zero', L('Skala od zera', 'Шкала от нуля', 'Scale from zero'), !!o.zero)}` : ''}${tog('avg', L('Linia średniej', 'Линия среднего', 'Average line'), !!o.avg)}`;
  const rows = src.rows ? src.rows(x, pts, all) : pts.slice().reverse().map(p => { const i = all.indexOf(p), pr = all[i - 1], d = pr ? p.v - pr.v : null;
    const kind = c.k === 'w' && p.r.k !== 'weigh' ? kName(p.r.k) : (p.r.note || '').slice(0, 50);
    return `<button class="chrow" data-rec="${esc(p.r.id)}"><span><b>${esc(fDay(p.at))}</b><small>${esc(fTime(p.at))}${kind ? ' · ' + esc(kind) : ''}</small></span><b>${esc(src.fmt(p.v, big))}</b><em>${d == null ? '' : esc(src.dfmt(d, big))}</em></button>`; }).join('');
  const add = src.add(x);
  return `<div class="scrim" data-chclose="1"></div><div class="bl-sheet full chsheet ${src.g}" role="dialog" aria-label="${esc(src.title())}"><div class="grip"></div>
  <div class="head"><h3>${ic(src.icon, 20)}<span>${esc(src.title())}<small>${esc(src.name(x))}</small></span></h3><button class="bl-x" data-chclose="1" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 18)}</button></div>
  <div class="shbody">
    <section class="chcard"><div class="sub2">${L('Okres', 'Период', 'Period')}</div><div class="bl-chips chper">${per}</div>${dates}</section>
    ${tiles}
    <section class="chcard chplot">${src.svg ? src.svg(x, pts, x0, x1, o) : chSvg(src, pts, x0, x1, o, big)}</section>
    <section class="chcard"><div class="sub2">${L('Ustawienia', 'Настройки', 'Settings')}</div>${sets}</section>
    <section class="chcard"><div class="sub2">${src.count}: ${pts.length}${pts.length !== all.length ? ` ${L('z', 'из', 'of')} ${all.length}` : ''}</div>${rows ? `${src.head ? src.head() : `<div class="chhead"><span>${L('Data', 'Дата', 'Date')}</span><span>${L('Wartość', 'Значение', 'Value')}</span><span>${L('Zmiana', 'Изменение', 'Change')}</span></div>`}<div class="chrows">${rows}</div>` : `<p class="tip">${L('W tym okresie brak pomiarów', 'За этот период замеров нет', 'No readings in this period')}</p>`}</section>
  </div>
  <div class="chfoot">${add}<button class="bl-btn solid" data-chclose="1">${L('Gotowe', 'Готово', 'Done')}</button></div></div>`;
}
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () {
    _r(); if (!st.chart) return;
    const host = document.querySelector('.cardscr') || document.querySelector('#app > .app'); if (!host) return;
    host.insertAdjacentHTML('beforeend', chSheet());
    const n = host.querySelector('.chsheet .shbody'); if (n && st.chartY != null) n.scrollTop = st.chartY;
  };
  const _g = go; go = function (o) { if (o && o.scr) st.chart = null; return _g(o); };
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-chopen],[data-chclose],[data-chper],[data-chopt]');
  const inSheet = e.target.closest('.chsheet');
  if (!b) { if (inSheet && e.target.closest('[data-rec],[data-wg-new],[data-tadd],[data-stnew]')) st.chart = null; return; } // a record or «Dodaj» closes the sheet first
  e.preventDefault(); e.stopImmediatePropagation();
  const keepY = () => { const s = document.querySelector('.chsheet .shbody'); st.chartY = s ? s.scrollTop : null; };
  const d = b.dataset;
  if (d.chopen) { const [k, id] = d.chopen.split(':'); st.chart = {k, id, per: 30}; st.chartY = 0; return render(); }
  if (d.chclose) { st.chart = null; return render(); }
  if (d.chper != null) { keepY(); st.chart.per = +d.chper; return render(); }
  if (d.chopt) { keepY(); const o = chOpt(st.chart.k); o[d.chopt] = d.chopt === 'unit' ? d.v : d.v === '1'; /* also «h:<scale>» (ids.js: hide a scale's line) */ chSetOpt(st.chart.k, o); return render(); }
}, true);
document.addEventListener('change', e => {
  const i = e.target.closest && e.target.closest('[data-chd]'); if (!i || !st.chart) return;
  const all = CH_SRC[st.chart.k].pts(CH_SRC[st.chart.k].of(st.chart.id)), [x0, x1] = chRange(st.chart, all);
  const s = document.querySelector('.chsheet .shbody'); st.chartY = s ? s.scrollTop : null;
  st.chart = Object.assign(st.chart, {per: 'c', from: ymd(x0), to: ymd(x1)}, {[i.dataset.chd]: i.value});
  render();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && st.chart) { st.chart = null; render(); } });
// crosshair + tooltip: the nearest reading by time
function chHover(e) {
  const svg = e.target.closest && e.target.closest('svg[data-chsvg]'); if (!svg || !st.chart) return; chDim();
  const c = st.chart, src = CH_SRC[c.k], x = src.of(c.id); if (!x) return;
  const all = src.pts(x), o = chOpt(c.k), big = src.big(all, o), [x0, x1] = chRange(c, all), pts = all.filter(p => p.at >= x0 && p.at <= x1); if (!pts.length) return;
  const g = chGeom(pts, x0, x1, o), mx = ptFrac(svg, e)[0] * CW;
  const p = pts.reduce((a, b) => Math.abs(g.X(b.at) - mx) < Math.abs(g.X(a.at) - mx) ? b : a), cx = g.X(p.at);
  const ln = svg.querySelector('.chx'), tip = svg.parentNode.querySelector('.chtip');
  ln.setAttribute('x1', cx); ln.setAttribute('x2', cx); ln.setAttribute('visibility', 'visible');
  svg.querySelectorAll('.chd').forEach(d => d.classList.toggle('on', Math.abs(+d.getAttribute('cx') - cx) < 0.2));
  tip.hidden = false; tip.textContent = '';
  const s = document.createElement('span'); s.textContent = `${fDay(p.at)} ${fTime(p.at)}`;
  if (src.tip) { tip.append(s); for (const t of src.tip(p, o)) { const v = document.createElement('b'); v.textContent = t; tip.append(v); } } else { const v = document.createElement('b'); v.textContent = src.fmt(p.v, big); tip.append(v, s); }
  const bw = svg.clientWidth || svg.getBoundingClientRect().width, px = cx / CW * bw; tip.style.left = Math.min(Math.max(px, 60), bw - 60) + 'px';
}
document.addEventListener('pointermove', chHover);
document.addEventListener('pointerdown', chHover);
document.addEventListener('pointerleave', e => { const s = e.target.closest && e.target.closest('svg[data-chsvg]'); if (!s) return; s.querySelector('.chx').setAttribute('visibility', 'hidden'); s.parentNode.querySelector('.chtip').hidden = true; }, true);
document.head.insertAdjacentHTML('beforeend', `<style>
.chexp{flex:none;margin-left:auto;display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:0 11px;border:0;border-radius:999px;background:var(--soft);color:var(--ink);font:700 12.5px/1 var(--font-text);cursor:pointer;align-self:center}
.wcnow{align-items:center!important}.wcnow>span{flex:0 1 auto;min-width:0}
.tsegl{display:flex;align-items:center;gap:8px;margin:2px 0 6px}.tsegl>span{font:600 12.5px/1.2 var(--font-text);color:var(--muted)}
.chall{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;min-height:40px;margin-top:4px;border:0;border-top:1px solid var(--line);background:none;color:var(--accent);font:700 13px/1 var(--font-text);cursor:pointer}
.chsheet h3>span{display:flex;flex-direction:column;min-width:0}.chsheet h3 small{font:600 13px/1.25 var(--font-text);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chsheet .shbody{gap:10px}
.chcard{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:16px;background:var(--bg)}
.chcard .sub2{margin:0}
.chper{flex-wrap:wrap}
.chdates{display:grid;grid-template-columns:1fr 1fr;gap:8px}.chdates label{display:flex;flex-direction:column;gap:4px;min-width:0}.chdates span{font:700 11.5px/1 var(--font-text);text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}.chdates .inp{min-width:0;width:100%}
.chtiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.chtiles>div{display:flex;flex-direction:column;gap:3px;min-width:0;padding:10px;border-radius:14px;background:var(--bg)}
.chtiles span{font:600 11.5px/1 var(--font-text);color:var(--muted)}.chtiles b{font:800 16px/1.15 var(--font-display);overflow-wrap:anywhere}.chtiles small{font:600 11.5px/1.2 var(--font-text);color:var(--muted)}
@media(max-width:480px){.chtiles{grid-template-columns:1fr 1fr}}
.chplot{position:relative;padding:10px 8px}
.chsvg{display:block;width:100%;height:auto;overflow:visible;touch-action:pan-y}
.chsvg text{fill:var(--muted);font:600 12px var(--font-text)}
.chsvg .chg{stroke:var(--line);stroke-width:1}
.chsvg .chl{fill:none;stroke:var(--accent);stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}
.chsvg .cha{fill:var(--accent);opacity:.1}
.chsvg .chd{fill:var(--card);stroke:var(--accent);stroke-width:2}.chsvg .chd.last,.chsvg .chd.on{fill:var(--accent)}
.chsheet.g-keep .chsvg .chl{stroke:var(--g)}.chsheet.g-keep .chsvg .chd{stroke:var(--g)}.chsheet.g-keep .chsvg .chd.last,.chsheet.g-keep .chsvg .chd.on{fill:var(--g)}
.chsvg .chavg{stroke:var(--muted);stroke-width:1.5;stroke-dasharray:5 5}.chsvg .chavgt{fill:var(--muted);font-weight:700}
.chsvg .chx{stroke:var(--muted);stroke-width:1;stroke-dasharray:3 3}.chsvg .chhit{fill:transparent;cursor:crosshair}
.chtip{position:absolute;top:6px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px;padding:6px 10px;border-radius:10px;background:var(--ink);color:var(--card);pointer-events:none;white-space:nowrap}.chtip b{font:800 14px/1.1 var(--font-display)}.chtip span{font:600 11.5px/1.1 var(--font-text);opacity:.8}.chtip[hidden]{display:none}
.chset{display:flex;align-items:center;justify-content:space-between;gap:12px}.chset>span{font:600 14px/1.2 var(--font-text)}.chseg{grid-template-columns:repeat(3,auto)!important;min-width:180px}.chseg button{padding:0 12px}
.chtog{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:44px;padding:0;border:0;background:none;color:var(--ink);font:600 14px/1.2 var(--font-text);text-align:left;cursor:pointer}
.chtog i{flex:none;position:relative;width:44px;height:26px;border-radius:13px;background:var(--line);transition:background .15s}.chtog i::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25);transition:transform .15s}
.chtog[aria-checked=true] i{background:var(--accent)}.chtog[aria-checked=true] i::after{transform:translateX(18px)}
.chhead,.chrow{display:grid;grid-template-columns:1fr auto 84px;gap:10px;align-items:center}
.chhead{padding:0 6px;font:700 11px/1 var(--font-text);text-transform:uppercase;letter-spacing:.04em;color:var(--muted)}.chhead span:nth-child(n+2){text-align:right}
.chrows{display:flex;flex-direction:column}
.chrow{min-height:50px;padding:6px;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);text-align:left;cursor:pointer}
.chrow>span{display:flex;flex-direction:column;gap:2px;min-width:0}.chrow>span b{font:700 14px/1.2 var(--font-text)}.chrow small{font:500 12px/1.2 var(--font-text);color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.chrow>b{font:800 15px/1.1 var(--font-text);text-align:right}.chrow em{font:600 12.5px/1 var(--font-text);font-style:normal;color:var(--muted);text-align:right}
.chfoot{display:flex;gap:8px;justify-content:flex-end}.chfoot .bl-btn{min-height:48px;margin:0;width:auto;flex:0 1 auto}.chfoot .bl-btn.solid{min-width:130px}
@media(max-width:480px){.chfoot .bl-btn{flex:1}}
</style>`);
