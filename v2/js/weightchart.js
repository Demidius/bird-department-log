// weightchart.js — «Wykres masy» on the animal card, right before the photos (after «W tej samej wolierze»).
// A fold like «W tej samej wolierze» (one open / closed state per user for all cards). Folded, its line shows the latest trend
// per day (between the last two weighings at least 12 h apart: «+12 g/dzień»), or the only weight if there is just one.
// Open: the last month's chart (charts.js chMonth; fewer than 2 weighings in the month → the last two), its newest weighings with the change
// (a row opens its record), «Rozwiń» and «Wszystkie ważenia: N» open the full chart sheet (charts.js).
// The data are the animal's own records with a weight (f.w + f.wu, default kg): «Ważenie», «Zabieg» with a weight, plans.
// No weighings — the line stays, says «brak ważeń» and does not open.
const wcKey = () => 'v2wchart-' + (me || '');
const wcOpen = () => store.get(wcKey()) === '1';
const wcG = r => { const w = num(r.f && r.f.w); return w > 0 ? (r.f.wu === 'g' ? w : w * 1000) : null; };
const wcPoints = a => recsOf(a).map(r => ({r, at: r.at, g: wcG(r)})).filter(p => p.g != null).concat(typeof rsWeights === 'function' ? rsWeights(a) : []).sort((x, y) => x.at - y.at);
const wcFmtW = (g, big) => big ? `${(g / 1000).toLocaleString(LOC(), {maximumFractionDigits: g >= 10000 ? 1 : 2})} kg` : `${Math.round(g).toLocaleString(LOC())} g`;
const wcFmtD = (g, big) => { const s = g > 0 ? '+' : g < 0 ? '−' : '±', v = Math.abs(g);
  if (big && v >= 1000) return s + `${(v / 1000).toLocaleString(LOC(), {maximumFractionDigits: 2})} kg`;
  return s + `${v.toLocaleString(LOC(), {maximumFractionDigits: v < 10 ? 1 : 0})} g`; };
function wcTrend(pts) {
  const last = pts[pts.length - 1]; let prev = null;
  for (let i = pts.length - 2; i >= 0; i--) if (last.at - pts[i].at >= 432e5) { prev = pts[i]; break; }
  if (!prev) return null;
  return (last.g - prev.g) / ((last.at - prev.at) / 864e5);
}
function wcSvg(pts, big, x0, x1, mid) {
  const W = 340, H = 170, l = 52, r = 12, t = 12, b = 26;
  let lo = Math.min(...pts.map(p => p.g)), hi = Math.max(...pts.map(p => p.g));
  const pad = Math.max((hi - lo) * 0.12, hi * 0.02, 1); lo = Math.max(0, lo - pad); hi += pad;
  const t0 = x0 ?? pts[0].at, t1 = x1 ?? pts[pts.length - 1].at, span = t1 - t0 || 1;
  const X = at => pts.length === 1 && x0 == null ? (l + W - r) / 2 : l + (at - t0) / span * (W - l - r), Y = g => t + (hi - g) / (hi - lo) * (H - t - b);
  const grid = [0, 0.5, 1].map(k => { const g = lo + (hi - lo) * k, y = Y(g); return `<line x1="${l}" x2="${W - r}" y1="${y}" y2="${y}" class="wcg"/><text x="${l - 6}" y="${y + 4}" text-anchor="end" class="wct">${esc(wcFmtW(g, big))}</text>`; }).join('');
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.at).toFixed(1)} ${Y(p.g).toFixed(1)}`).join(' ');
  const p0 = pts[0].at, p1 = pts[pts.length - 1].at;
  const area = pts.length > 1 ? `<path d="${line} L${X(p1).toFixed(1)} ${H - b} L${X(p0).toFixed(1)} ${H - b} Z" class="wca"/>` : '';
  const dots = pts.map((p, i) => `<circle cx="${X(p.at).toFixed(1)}" cy="${Y(p.g).toFixed(1)}" r="${i === pts.length - 1 ? 4.5 : 3}" class="wcd${i === pts.length - 1 ? ' last' : ''}"><title>${esc(fDate(p.at) + ' · ' + wcFmtW(p.g, big))}</title></circle>`).join('');
  const xl = `<text x="${l}" y="${H - 7}" class="wct">${esc(fDate(t0))}</text>${mid ? `<text x="${(l + W - r) / 2}" y="${H - 7}" text-anchor="middle" class="wct wcmid">${esc(mid)}</text>` : ''}${pts.length > 1 || x1 != null ? `<text x="${W - r}" y="${H - 7}" text-anchor="end" class="wct">${esc(fDate(t1))}</text>` : ''}`;
  return `<svg class="wcsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L('Wykres masy', 'График веса', 'Weight chart')}">${grid}${area}${pts.length > 1 ? `<path d="${line}" class="wcl"/>` : ''}${dots}${xl}</svg>`;
}
function weightBlock(a, pts = wcPoints(a), add = "") {
  if (!pts.length) return `<div class="sec wcsec wcnone"><span class="fchev">${ic('chev', 16, 2.6)}</span><span>${L('Wykres masy', 'График веса', 'Weight chart')}</span><span class="wcsum">${L('brak ważeń', 'нет взвешиваний', 'no weighings')}</span>${add.replace(' wide ', ' ')}</div>`;
  const big = Math.max(...pts.map(p => p.g)) >= 2000, tr = wcTrend(pts), last = pts[pts.length - 1], open = wcOpen();
  const day = L('dzień', 'день', 'day');
  const sum = tr == null ? wcFmtW(last.g, big) : `${wcFmtD(tr, big)}/${day}`;
  const head = `<div class="sec secfold wcsec" data-wcfold="1" role="button" tabindex="0" aria-expanded="${open}"><span class="fchev">${ic('chev', 16, 2.6)}</span><span>${L('Wykres masy', 'График веса', 'Weight chart')}</span><span class="wcsum${tr == null ? '' : tr > 0 ? ' up' : tr < 0 ? ' down' : ''}">${esc(sum)}</span></div>`;
  if (!open) return head;
  const m = chMonth(pts), mp = m.pts;
  const rows = mp.slice(-4).reverse().map(p => { const i = pts.indexOf(p), pr = pts[i - 1], d = pr ? p.g - pr.g : null;
    return `<button class="wcrow" data-rec="${esc(p.r.id)}"><span>${esc(fDay(p.at))}</span><b>${esc(wcFmtW(p.g, big))}</b><em>${d == null ? '' : esc(wcFmtD(d, big))}</em></button>`; }).join('');
  const exp = `<button type="button" class="chexp" data-chopen="w:${esc(a.id)}" aria-label="${L('Rozwiń wykres', 'Развернуть график', 'Expand chart')}">${ic('expand', 15, 2.4)}<span>${L('Rozwiń', 'Развернуть', 'Expand')}</span></button>`;
  return head + `<div class="wcbox"><div class="wcnow"><b>${esc(wcFmtW(last.g, big))}</b><span>${esc(fDay(last.at))}${tr == null ? '' : ` · ${esc(wcFmtD(tr, big))}/${day}`}</span>${exp}</div>${wcSvg(mp, big, m.x0, m.x1, m.month ? L('ostatnie 30 dni', 'последние 30 дней', 'last 30 days') : '')}<div class="wcrows">${rows}</div><button type="button" class="chall" data-chopen="w:${esc(a.id)}">${L('Wszystkie ważenia', 'Все взвешивания', 'All weighings')}: ${pts.length}${ic('chev', 14, 2.6)}</button></div>`;
}
const _photoBlockWc = photoBlock;
photoBlock = function (kind, id, ownerType) {
  const h = _photoBlockWc.apply(this, arguments);
  if (kind !== 'an') return h;
  const a = typeof anById === 'function' ? anById(id) : null;
  const add = a && canWrite() && a.status !== 'out' ? `<button class="bl-btn wide wg-new" data-wg-new="${esc(a.id)}">${ic('plus',17)}${L('Dodaj ważenie','Добавить взвешивание','Add weighing')}</button>` : '';
  if (!a) return h;
  const pts = wcPoints(a);
  return weightBlock(a, pts, add) + (pts.length ? add : '') + h;
};
document.addEventListener('click', e => { if (!e.target.closest('[data-wcfold]')) return; e.preventDefault(); e.stopImmediatePropagation(); store.set(wcKey(), wcOpen() ? '0' : '1'); render(); }, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-wcfold]')) { e.preventDefault(); e.target.click(); } });
document.head.insertAdjacentHTML('beforeend', `<style>
.wcsec .wcsum{flex:none;margin-left:auto;font:700 12.5px/1 var(--font-text)!important;letter-spacing:0!important;text-transform:none;padding:4px 9px;border-radius:999px;color:var(--ink-2);background:var(--soft)}
.wcsec .wcsum.up{color:var(--keep);background:var(--keep-soft)}.wcsec .wcsum.down{color:var(--health);background:var(--health-soft)}
.wcnone{align-items:center;flex-wrap:wrap;row-gap:5px}.wcnone .wg-new{margin:0 0 0 6px;min-height:36px;padding:6px 9px;width:auto;font-size:13px;letter-spacing:normal;text-transform:none;white-space:nowrap;align-self:center}
@media(max-width:480px){.wcnone .wg-new{margin-left:auto}.wcnone .wcsum{font-size:11px!important}.wcnone{font-size:12px!important}}.wcnone>span:nth-child(2){flex:1}.wcnone .fchev{flex:none;display:flex;align-items:center;margin:0 6px 0 -2px;opacity:.3}.wcnone .wcsum{font-weight:600!important;opacity:.8}
.wcbox{padding:12px 12px 8px;border-radius:var(--radius-card);background:var(--card);box-shadow:var(--shadow-card)}
.wcnow{display:flex;align-items:baseline;gap:8px;margin:0 2px 6px}.wcnow b{font:800 22px/1.1 var(--font-display)}.wcnow span{font:500 12.5px/1.3 var(--font-text);color:var(--muted)}
.wcsvg{display:block;width:100%;max-width:560px;height:auto;overflow:visible}
.wcsvg .wcg{stroke:var(--line);stroke-width:1}.wcsvg .wct{fill:var(--muted);font:600 10.5px var(--font-text)}.wcsvg .wcl{fill:none;stroke:var(--accent);stroke-width:2.4;stroke-linejoin:round;stroke-linecap:round}
.wcsvg .wca{fill:var(--accent);opacity:.1}
.wcsvg .wcd{fill:var(--card);stroke:var(--accent);stroke-width:2}.wcsvg .wcd.last{fill:var(--accent)}
.wcrows{display:flex;flex-direction:column;margin-top:6px}
.wcrow{display:grid;grid-template-columns:1fr auto 72px;gap:10px;align-items:center;min-height:42px;padding:0 4px;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:500 13.5px/1.2 var(--font-text);text-align:left;cursor:pointer}
.wcrow b{font-weight:700}.wcrow em{font-style:normal;text-align:right;color:var(--muted);font-weight:600;font-size:12.5px}
.wcbox .tip{margin:6px 4px 2px}.wcsvg .wcmid{opacity:.7}
</style>`);
