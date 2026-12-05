// qrcard.js — v2: QR code of the animal card (loads after ux3.js; uses qrcode.js).
// Button next to the pencil → a window with the code of the link to this card (…/v2/?a=<id>), name, species, mark / ring;
// Download (PNG label), Print (label only), Share (picture + link; or the link is copied).
// Opening such a link (phone camera) shows this card; without a session — after signing in. Access is still by account.
// Print options (owner's request): code size — whole page, or the side of the code square in cm (1,5–18); number of copies.
// «More» → «QR codes to print»: a list of cards (+ adds, copies per card, remove), printed together on A4 sheets; the card's
// QR window can also add the card to that list. Size, copies and the list are kept on this device (store v2qrprint, v2qrlist).
// Scan: «+» menu → «Scan QR code» → full-screen camera; a code of this journal (…?a=<id>) opens that card at once, other codes
// get a short note. BarcodeDetector where the browser has it (Chrome, Android), otherwise jsQR 1.4.0 from the CDN (with SRI, first use).

BirdLog.icons.qr = '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM19 14h1M14 19v1M18 18h2v2h-2z"/>';
const QR_SITE = 'https://demidius.github.io/bird-department-log/v2/';
const qrUrl = a => (/\.github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/index\.html$/, '') : QR_SITE) + '?a=' + a.id;
let QR_OPEN = null;
try {
  const q = new URLSearchParams(location.search).get('a');
  if (q && /^[0-9a-f-]{36}$/i.test(q)) { QR_OPEN = q; sessionStorage.setItem('v2qr', q); history.replaceState(history.state, '', location.pathname + location.hash); }
  else QR_OPEN = sessionStorage.getItem('v2qr');
} catch (x) {}
let qrWait = 0;
const qrOpen = () => {
  qrWait = 0; const id = QR_OPEN; QR_OPEN = null; try { sessionStorage.removeItem('v2qr'); } catch (x) {}
  const a = id && anById(id);
  if (a) go({scr: 'card', ani: a.id}); else toast(L('Nie znaleziono karty z kodu QR', 'Карточка из QR-кода не найдена', 'Card from the QR code not found'));
};
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () { _r(); if (QR_OPEN && st.gate === 'app' && !qrWait) { qrWait = 1; setTimeout(qrOpen, 0); } };
  const _g = go; go = function (o) { if (o && o.scr) st.qr = null; return _g(o); };
});
addEventListener('popstate', e => { if (!st.qr && !st.qrpick) return; e.stopImmediatePropagation(); st.qr = null; st.qrpick = 0; st.qrpo = 0; history.pushState({v2: 1, nav: navOf()}, ''); render(); });
const qrMake = a => { const q = qrcode(0, 'M'); q.addData(qrUrl(a)); q.make(); return q; };
function qrSvg(q) {
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return `<svg class="qrsvg" viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
const qrLines = a => { const s = spBy(a.species_id), sp = s ? spName(s) : '', lat = s && s.latin && s.latin !== sp ? s.latin : '';
  return [[a.name, 'b'], [sp && sp !== a.name ? sp : '', ''], [lat, 'i'], [a.ring ? L('Znak / obrączka', 'Знак / кольцо', 'Mark / ring') + ': ' + a.ring : '', '']].filter(x => x[0]); };
function qrCanvas(a) {
  const q = qrMake(a), n = q.getModuleCount(), W = 640, k = Math.floor(W / (n + 8)), qs = n * k, x0 = (W - qs) / 2, y0 = 4 * k;
  const lines = qrLines(a), spec = {b: [36, '800', ''], i: [24, '500', 'italic '], '': [26, '600', '']};
  const H = y0 + qs + 20 + lines.reduce((s, [, t]) => s + spec[t][0] * 1.35, 0) + 30;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = Math.round(H); const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, cv.height); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) g.fillRect(x0 + c * k, y0 + r * k, k, k);
  let y = y0 + qs + 20; g.textAlign = 'center'; g.textBaseline = 'top';
  for (const [txt, t] of lines) { let [sz, wt, st0] = spec[t];
    do { g.font = `${st0}${wt} ${sz}px Manrope, Inter, Arial, sans-serif`; sz -= 1; } while (g.measureText(txt).width > W - 48 && sz > 12);
    g.fillStyle = t === 'b' ? '#000' : '#333'; g.fillText(txt, W / 2, y); y += spec[t][0] * 1.35; }
  return cv;
}
const qrFile = a => String(a.name || 'karta').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'karta';
const qrBlob = a => new Promise(res => qrCanvas(a).toBlob(res, 'image/png'));
async function qrDownload(a) {
  const b = await qrBlob(a), u = URL.createObjectURL(b), l = document.createElement('a');
  l.href = u; l.download = `QR ${qrFile(a)}.png`; document.body.appendChild(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
// print: each code `n` times; whole page (one code per A4 sheet) or the code square `cm` wide, labels side by side with a thin cutting line
const QRS_K = 'v2qrprint', QRL_K = 'v2qrlist';
const qrLoad = (k, d) => { try { const v = JSON.parse(store.get(k) || 'null'); return v == null ? d : v; } catch (x) { return d; } };
const QRS = Object.assign({mode: 'page', cm: 5, n: 1}, qrLoad(QRS_K, {}));
let QRL = (qrLoad(QRL_K, []) || []).filter(x => x && x.id).map(x => ({id: x.id, n: Math.min(60, Math.max(1, +x.n || 1))}));
const qrSave = () => { store.set(QRS_K, JSON.stringify(QRS)); store.set(QRL_K, JSON.stringify(QRL)); };
function qrPrintMany(items) {
  items = items.filter(x => x.a && x.n > 0); if (!items.length) return;
  const page = QRS.mode !== 'cm', cm = +QRS.cm;
  if (!page && !(cm >= 1.5 && cm <= 18)) return toast(L('Rozmiar kodu: od 1,5 do 18 cm', 'Размер кода: от 1,5 до 18 см', 'Code size: from 1.5 to 18 cm'));
  let el = document.getElementById('qrprint'); if (!el) { el = document.createElement('div'); el.id = 'qrprint'; document.body.appendChild(el); }
  el.className = page ? 'qrpage' : 'qrcm';
  el.innerHTML = items.map(({a, n}) => {
    const src = qrCanvas(a).toDataURL('image/png'), m = qrMake(a).getModuleCount(), k = Math.floor(640 / (m + 8)), w = cm * 640 / (m * k);
    return Array.from({length: n}, () => page ? `<div class="qrpg"><img alt="QR" src="${src}"></div>` : `<div class="qrcut"><img alt="QR" src="${src}" style="width:${w.toFixed(2)}cm"></div>`).join('');
  }).join('');
  document.body.classList.add('qrp'); const done = () => { document.body.classList.remove('qrp'); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done); setTimeout(() => window.print(), 50);
}
const qrPrint = a => qrPrintMany([{a, n: QRS.n}]);
const qrStep = (id, n) => `<div class="qrstep"><button class="bl-btn icon" data-qrn="${id}" data-d="-1" aria-label="−">−</button><b>${n}</b><button class="bl-btn icon" data-qrn="${id}" data-d="1" aria-label="+">+</button></div>`;
const qrOpts = copies => `<div class="qropt"><div class="bl-field"><span>${L('Rozmiar kodu', 'Размер кода', 'Code size')}</span><div class="seg2 qrseg"><button data-qrmode="page" aria-pressed="${QRS.mode !== 'cm'}">${L('Cała strona', 'На весь лист', 'Whole page')}</button><button data-qrmode="cm" aria-pressed="${QRS.mode === 'cm'}">${L('W centymetrach', 'В сантиметрах', 'In centimetres')}</button></div>`
  + (QRS.mode === 'cm' ? `<div class="numrow qrcmrow"><input class="inp" id="qrcm" inputmode="decimal" value="${esc(String(QRS.cm).replace('.', ','))}"><em>${L('cm — bok kwadratu kodu', 'см — сторона квадрата кода', 'cm — side of the code square')}</em></div>` : '') + '</div>'
  + (copies ? `<div class="bl-field"><span>${L('Ile kopii', 'Сколько копий', 'Copies')}</span>${qrStep('one', QRS.n)}</div>` : '') + '</div>';
function qrListScreen() {
  const rows = QRL.map((x, i) => { const a = anById(x.id); if (!a) return '';
    return `<div class="qrrow"><span class="bl-av">${esc(anInit(a))}</span><span class="mt"><b>${esc(anTitle(a))}</b><small>${esc(suffix(a) || a.name)}</small></span>${qrStep(i, x.n)}<button class="bl-x sm" data-qrdel="${i}" aria-label="${L('Usuń z listy', 'Убрать из списка', 'Remove from the list')}">${ic('x', 14, 2.4)}</button></div>`; }).join('');
  const total = QRL.reduce((s, x) => s + (anById(x.id) ? x.n : 0), 0);
  return `${head(L('Kody QR do druku', 'QR-коды для печати', 'QR codes to print'))}<div class="scroll">
  <div class="mgrp qrbox">${qrOpts(false)}</div>
  <div class="sec"><span>${L('Karty', 'Карточки', 'Cards')} · ${QRL.filter(x => anById(x.id)).length}</span><button class="secadd" data-qrpick="1">${ic('plus', 14, 2.6)}${L('Dodaj', 'Добавить', 'Add')}</button></div>
  ${rows ? `<div class="mgrp qrlist">${rows}</div>` : `<p class="empty">${L('Lista jest pusta — dodaj karty przyciskiem +', 'Список пуст — добавь карточки кнопкой +', 'The list is empty — add cards with +')}</p>`}
  ${total ? `<button class="bl-btn solid save wide qrgo" data-qrgo="list">${ic('print', 18)}${L(`Drukuj (${total})`, `Распечатать (${total})`, `Print (${total})`)}</button><button class="bl-btn wide qrclr" data-qrclear="1">${L('Wyczyść listę', 'Очистить список', 'Clear the list')}</button>` : ''}</div>${st.qrpick ? qrPicker() : ''}`;
}
function qrPicker() {
  const q = key(st.qrq || ''), sel = new Set(QRL.map(x => x.id));
  const list = anActive().filter(a => !q || key([anTitle(a), a.name, a.ring || ''].join(' ')).includes(q)).sort((a, b) => anTitle(a).localeCompare(anTitle(b), LOC(), {numeric: true})).slice(0, 300);
  return `<div class="scrim" data-qrpick="0"></div><div class="bl-sheet full qrpk"><div class="grip"></div><div class="head"><h3>${ic('qr', 20)}${L('Dodaj karty', 'Добавить карточки', 'Add cards')}</h3><button class="bl-x" data-qrpick="0">${ic('x', 18)}</button></div>
  <label class="bl-search">${ic('search', 18)}<input id="qrq" type="search" value="${esc(st.qrq || '')}" placeholder="${L('Gatunek, imię, obrączka…', 'Вид, кличка, кольцо…', 'Species, name, ring…')}" autocomplete="off"></label>
  <div class="shbody">${list.map(a => `<button class="bl-who qrpkrow" data-qrtog="${esc(a.id)}"><span class="bl-av">${esc(anInit(a))}</span><span><b>${esc(anTitle(a))}</b><small>${esc(suffix(a) || a.name)}</small></span><span class="ck ${sel.has(a.id) ? 'on' : ''}">${sel.has(a.id) ? ic('check', 14, 3) : ''}</span></button>`).join('') || `<p class="empty">${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p>`}</div>
  <button class="bl-btn solid save wide" data-qrpick="0" style="background:var(--fab);color:var(--on-fab)">${L('Gotowe', 'Готово', 'Done')} · ${QRL.length}</button></div>`;
}
const qrAdd = id => { if (QRL.some(x => x.id === id)) return false; QRL.push({id, n: 1}); qrSave(); return true; };
async function qrShare(a) {
  const url = qrUrl(a), title = a.name, copied = () => toast(L('Link skopiowany', 'Ссылка скопирована', 'Link copied'));
  try {
    const f = new File([await qrBlob(a)], `QR ${qrFile(a)}.png`, {type: 'image/png'});
    if (navigator.canShare && navigator.canShare({files: [f]})) return await navigator.share({files: [f], title, text: `${title}\n${url}`});
    if (navigator.share) return await navigator.share({title, url});
  } catch (x) { if (x && x.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); copied(); } catch (x) { toast(url); }
}
const _animalCardQr = animalCard;
animalCard = function () {
  let h = _animalCardQr(); const a = anById(st.ani); if (!a) return h;
  const i = h.indexOf('<div class="topbar">'), j = i < 0 ? -1 : h.indexOf('</span>', i);
  if (j >= 0) { const k = j + 7, ph = '<span style="width:40px"></span>', btn = `<button class="bl-x qrbtn" data-qr="1" aria-label="${L('Kod QR', 'QR-код', 'QR code')}">${ic('qr', 18)}</button>`;
    h = h.slice(0, k) + btn + (h.startsWith(ph, k) ? h.slice(k + ph.length) : h.slice(k)); }
  if (st.qr !== a.id) return h;
  const sheet = `<div class="scrim" data-qrclose="1"></div><div class="bl-sheet qrsh"><div class="grip"></div><div class="head"><h3>${ic('qr', 20)}${L('Kod QR karty', 'QR-код карточки', 'Card QR code')}</h3><button class="bl-x" data-qrclose="1">${ic('x', 18)}</button></div>
  <div class="qrlab">${qrSvg(qrMake(a))}${qrLines(a).map(([t, k]) => `<div class="qrl qrl-${k || 'n'}">${esc(t)}</div>`).join('')}</div>
  <p class="tip">${L('Zeskanuj aparatem telefonu — otworzy się ta karta (po zalogowaniu).', 'Наведи камеру телефона — откроется эта карточка (после входа).', 'Scan with a phone camera — this card opens (after signing in).')}</p>
  ${st.qrpo ? qrOpts(true) + `<div class="qrbtns"><button class="bl-btn" data-qrpo="0">${ic('back', 18)}${L('Wstecz', 'Назад', 'Back')}</button><button class="bl-btn solid" data-qrgo="one">${ic('print', 18)}${L('Drukuj', 'Распечатать', 'Print')}</button></div>`
    : `<div class="qrbtns"><button class="bl-btn" data-qrdo="dl">${ic('download', 18)}${L('Pobierz', 'Скачать', 'Download')}</button><button class="bl-btn" data-qrdo="pr">${ic('print', 18)}${L('Drukuj', 'Распечатать', 'Print')}</button><button class="bl-btn solid" data-qrdo="sh">${ic('share', 18)}${L('Wyślij', 'Отправить', 'Share')}</button></div>
  <button class="bl-btn wide qrtolist" data-qradd="${esc(a.id)}">${ic('list', 17)}${QRL.some(x => x.id === a.id) ? L('Na liście do druku', 'В списке для печати', 'In the print list') : L('Dodaj do listy druku', 'Добавить в список для печати', 'Add to the print list')}</button>`}</div>`;
  const e = h.lastIndexOf('</div>'); return e < 0 ? h + sheet : h.slice(0, e) + sheet + h.slice(e);
};
BirdLog.icons.download = BirdLog.icons.download || '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>';
BirdLog.icons.print = BirdLog.icons.print || '<path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="2"/><path d="M7 14h10v6H7z"/>';
BirdLog.icons.share = BirdLog.icons.share || '<path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M6 12v7a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-7"/>';
document.addEventListener('click', e => {
  const t = e.target;
  if (t.closest('[data-qr]')) { e.preventDefault(); e.stopImmediatePropagation(); st.qr = st.ani; st.qrpo = 0; return render(); }
  if (t.closest('[data-qrclose]')) { e.preventDefault(); e.stopImmediatePropagation(); st.qr = null; st.qrpo = 0; return render(); }
  const d = t.closest('[data-qrdo]'); if (!d) return; e.preventDefault(); e.stopImmediatePropagation();
  const a = anById(st.qr); if (!a) return;
  if (d.dataset.qrdo === 'dl') qrDownload(a); else if (d.dataset.qrdo === 'pr') { st.qrpo = 1; render(); } else qrShare(a);
}, true);
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-qrmode],[data-qrn],[data-qrdel],[data-qrpick],[data-qrtog],[data-qrgo],[data-qrpo],[data-qradd],[data-qrclear]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation(); const x = b.dataset;
  if (x.qrmode) { QRS.mode = x.qrmode; qrSave(); }
  else if (x.qrn != null) { const o = x.qrn === 'one' ? QRS : QRL[+x.qrn]; if (o) { o.n = Math.min(60, Math.max(1, (+o.n || 1) + +x.d)); qrSave(); } }
  else if (x.qrdel != null) { QRL.splice(+x.qrdel, 1); qrSave(); }
  else if (x.qrpick != null) { st.qrpick = x.qrpick === '1' ? 1 : 0; st.qrq = ''; }
  else if (x.qrtog) { const i = QRL.findIndex(y => y.id === x.qrtog); if (i >= 0) QRL.splice(i, 1); else QRL.push({id: x.qrtog, n: 1}); qrSave(); }
  else if (x.qrpo != null) st.qrpo = +x.qrpo;
  else if (x.qradd) { if (qrAdd(x.qradd)) toast(L('Dodano do listy druku (Więcej → Kody QR)', 'Добавлено в список печати (Ещё → QR-коды)', 'Added to the print list (More → QR codes)')); else toast(L('Karta jest już na liście', 'Карточка уже в списке', 'The card is already in the list')); }
  else if (x.qrclear) { if (await askConfirm(L('Wyczyścić listę?', 'Очистить список?', 'Clear the list?'), '', L('Wyczyść', 'Очистить', 'Clear'), true)) { QRL = []; qrSave(); } }
  else if (x.qrgo === 'one') { const a = anById(st.qr); if (a) qrPrint(a); return; }
  else if (x.qrgo === 'list') return qrPrintMany(QRL.map(y => ({a: anById(y.id), n: y.n})));
  render();
}, true);
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'qrcm') { const v = parseFloat(String(t.value).replace(',', '.')); if (v > 0) { QRS.cm = v; qrSave(); } }
  if (t.id === 'qrq') { st.qrq = t.value; render(); }
});
// «More» → «QR codes to print» (a screen of its own, scr 'qrlist'; main.js sends unknown screens to nowScreen)
const _nowQr = nowScreen;
nowScreen = function () { return st.scr === 'qrlist' ? qrListScreen() : _nowQr(); };
const _moreQr = moreScreen;
moreScreen = function () {
  const h = _moreQr(), i = h.indexOf('data-msheet="csv"'), j = i < 0 ? -1 : h.indexOf('</button>', i); if (j < 0) return h;
  const n = QRL.filter(x => anById(x.id)).length;
  return h.slice(0, j + 9) + `<button class="mrow" data-scr="qrlist"><span class="mic2">${ic('qr', 20)}</span><span class="mt"><b>${L('Kody QR do druku', 'QR-коды для печати', 'QR codes to print')}</b><small>${L('lista kart, rozmiar, kopie', 'список карточек, размер, копии', 'card list, size, copies')}</small></span>${n ? `<em>${n}</em>` : ''}<span class="chev">${ic('chev', 16, 2.4)}</span></button>` + h.slice(j + 9);
};
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); if (st.scr === 'qrlist') document.querySelectorAll('.bl-nav [data-scr=more], .pc-rail [data-scr=more]').forEach(b => b.setAttribute('aria-current', 'page')); }; });
document.head.insertAdjacentHTML('beforeend', '<style>.qrlab{display:flex;flex-direction:column;align-items:center;gap:2px;padding:16px 14px 14px;border-radius:18px;background:#fff;color:#000;border:1px solid var(--line)}.qrsvg{width:min(240px,62vw);height:auto;margin-bottom:8px}.qrl{text-align:center;word-break:break-word}.qrl-b{font:800 18px/1.25 var(--font-display,Manrope),sans-serif}.qrl-n{font:600 14px/1.3 var(--font-text);color:#333}.qrl-i{font:italic 500 13px/1.3 var(--font-text);color:#333}'
  + '.qrbtns{display:flex;gap:8px}.qrbtns .bl-btn{flex:1;display:flex;align-items:center;justify-content:center;gap:6px;min-width:0;padding:0 8px;font-size:14px;white-space:nowrap}.qrbtns .bl-btn.solid{background:var(--fab);color:var(--on-fab)}'
  + '.qrtolist{min-height:44px;font-size:14px;gap:6px}.qropt{display:flex;flex-direction:column;gap:12px}.qrseg{display:flex}.qrseg button{flex:1;font-size:13px}.qrcmrow{margin-top:8px}.qrcmrow .inp{max-width:110px}.qrcmrow .clrw{flex:none;width:140px}.qrcmrow em{flex:1}'
  + '.qrstep{display:flex;align-items:center;gap:4px;flex:none}.qrstep .bl-btn.icon{width:38px;min-height:38px;font-size:20px;background:var(--soft)}.qrstep b{min-width:24px;text-align:center;font:800 17px/1 var(--font-display)}'
  + '.qrbox{padding:14px}.qrrow{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 12px;border-top:1px solid var(--line)}.qrrow:first-child{border-top:0}.qrrow .bl-av{width:40px;height:40px;font-size:12px}.qrrow .mt{min-width:0}.qrrow .mt b,.qrrow .mt small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.qrgo{margin-top:16px;background:var(--fab);color:var(--on-fab);gap:8px}.qrclr{margin-top:8px}.qrpk .shbody{margin-top:4px}.qrpkrow .ck{pointer-events:none}'
  + '#qrprint{display:none}@media print{@page{size:A4;margin:1cm}body.qrp>*:not(#qrprint){display:none!important}html,body.qrp{height:auto!important;overflow:visible!important}body.qrp #qrprint{display:block!important}'
  + '#qrprint.qrpage .qrpg{height:26.5cm;display:flex;align-items:center;justify-content:center;break-after:page;page-break-after:always}#qrprint.qrpage .qrpg:last-child{break-after:auto;page-break-after:auto}#qrprint.qrpage img{max-width:18cm;max-height:25cm;width:18cm;height:auto;object-fit:contain}'
  + 'body.qrp #qrprint.qrcm{display:flex!important;flex-wrap:wrap;align-content:flex-start;gap:0}#qrprint.qrcm .qrcut{padding:2mm;border:0.2mm dashed #bbb;break-inside:avoid;page-break-inside:avoid}#qrprint.qrcm img{display:block;height:auto}}</style>');

/* scan a card's QR code */
const JSQR_SRC = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js', JSQR_SRI = 'sha384-b5Ya4Bq3qCyz39m2ISh+4DxjAIljdeFwK/BsXLuj9gugaNwAcj/ia15fxNZL9Nlx';
let SCAN = null;
const scanLib = () => window.jsQR ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = JSQR_SRC; s.integrity = JSQR_SRI; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
const scanId = t => { const m = String(t || '').match(/[?&]a=([0-9a-f-]{36})(?![0-9a-f-])/i); return m ? m[1].toLowerCase() : null; };
const scanMsg = (t, bad) => { if (!SCAN) return; const p = SCAN.el.querySelector('.scmsg'); p.textContent = t; p.classList.toggle('bad', !!bad); };
function scanStop() { if (!SCAN) return; clearTimeout(SCAN.timer); if (SCAN.stream) SCAN.stream.getTracks().forEach(t => t.stop()); SCAN.el.remove(); SCAN = null; }
function scanFound(txt) {
  const id = scanId(txt), a = id && anById(id);
  if (a) { scanStop(); go({scr: 'card', ani: a.id}); return true; }
  if (txt !== SCAN.last) { SCAN.last = txt; scanMsg(id ? L('Nie znaleziono tej karty (inny dział lub usunięta)', 'Карточка не найдена (другой отдел или удалена)', 'Card not found (another department or deleted)') : L('To nie jest kod karty z dziennika', 'Это не код карточки из журнала', 'This is not a journal card code'), true); }
  return false;
}
async function scanOpen() {
  if (SCAN) return;
  const el = document.createElement('div'); el.className = 'scanbox'; el.setAttribute('role', 'dialog');
  el.innerHTML = `<video playsinline muted autoplay></video><div class="scframe"></div><div class="sctop"><b>${L('Skanuj kod QR', 'Сканировать QR-код', 'Scan QR code')}</b><button class="bl-x" data-scanx="1" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 20)}</button></div><p class="scmsg">${L('Skieruj aparat na kod QR karty', 'Наведи камеру на QR-код карточки', 'Point the camera at a card QR code')}</p>`;
  el.querySelector('[data-scanx]').addEventListener('click', scanStop);
  document.body.appendChild(el); SCAN = {el, stream: null, timer: 0, last: ''};
  const v = el.querySelector('video'), mine = () => SCAN && SCAN.el === el;
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('nocam');
    const stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}}, audio: false});
    if (!mine()) { stream.getTracks().forEach(t => t.stop()); return; }
    SCAN.stream = stream; v.srcObject = stream; await v.play().catch(() => {});
  } catch (x) { return scanMsg(L('Brak dostępu do aparatu — zezwól na aparat w ustawieniach przeglądarki', 'Нет доступа к камере — разреши камеру в настройках браузера', 'No camera access — allow the camera in the browser settings'), true); }
  let det = null;
  try { if ('BarcodeDetector' in window && (await BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new BarcodeDetector({formats: ['qr_code']}); } catch (x) {}
  if (!det) { try { await scanLib(); } catch (x) { return scanMsg(L('Nie udało się wczytać skanera — sprawdź internet', 'Не удалось загрузить сканер — проверь интернет', 'Could not load the scanner — check the internet'), true); } }
  const cv = document.createElement('canvas'), g = cv.getContext('2d', {willReadFrequently: true});
  const tick = async () => {
    if (!mine()) return;
    let txt = null;
    try {
      if (v.readyState >= 2 && v.videoWidth) {
        if (det) { const r = await det.detect(v); txt = r && r[0] && r[0].rawValue; }
        else { const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)); cv.width = Math.round(v.videoWidth * k); cv.height = Math.round(v.videoHeight * k); g.drawImage(v, 0, 0, cv.width, cv.height);
          const d = g.getImageData(0, 0, cv.width, cv.height), r = jsQR(d.data, d.width, d.height, {inversionAttempts: 'dontInvert'}); txt = r && r.data; }
      }
    } catch (x) {}
    if (!mine() || (txt && scanFound(txt))) return;
    SCAN.timer = setTimeout(tick, 200);
  };
  tick();
}
// phone «back» closes the camera first (like the other windows: the history entry is put back)
addEventListener('popstate', e => { if (!SCAN) return; e.stopImmediatePropagation(); scanStop(); history.pushState({v2: 1, nav: navOf()}, ''); });
addEventListener('keydown', e => { if (SCAN && e.key === 'Escape') scanStop(); });
// fourth button of the «+» menu
const _stepMenuQr = stepMenu;
stepMenu = function () {
  const h = _stepMenuQr(), t = '</div><button class="bl-fab dialx"', i = h.lastIndexOf(t); if (i < 0) return h;
  return h.slice(0, i) + `<button class="dialbtn" data-scan="1"><span class="dic">${ic('qr', 22)}</span><span><b>${L('Skanuj kod QR', 'Сканировать QR-код', 'Scan QR code')}</b><small>${L('otwiera kartę zwierzęcia z kodu', 'открывает карточку животного по коду', 'opens the animal card from the code')}</small></span></button>` + h.slice(i);
};
document.addEventListener('click', e => { if (!e.target.closest('[data-scan]')) return; e.preventDefault(); e.stopImmediatePropagation(); st.add = null; render(); scanOpen(); }, true);
document.head.insertAdjacentHTML('beforeend', '<style>.scanbox{position:fixed;inset:0;z-index:200;background:#000;display:flex;align-items:center;justify-content:center;overflow:hidden}.scanbox video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}'
  + '.scframe{position:relative;width:min(70vw,70vh,320px);aspect-ratio:1;border:3px solid #fff;border-radius:24px;box-shadow:0 0 0 100vmax rgba(0,0,0,.45)}'
  + '.sctop{position:absolute;top:0;left:0;right:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:calc(14px + env(safe-area-inset-top)) 16px 12px;color:#fff}.sctop b{font:800 19px/1.2 var(--font-display)}.sctop .bl-x{width:44px;height:44px;background:rgba(255,255,255,.2);color:#fff}'
  + '.scmsg{position:absolute;left:16px;right:16px;bottom:calc(36px + env(safe-area-inset-bottom));margin:0;padding:12px 14px;border-radius:14px;background:rgba(0,0,0,.62);color:#fff;text-align:center;font:600 15px/1.35 var(--font-text)}.scmsg.bad{background:rgba(170,45,28,.9)}</style>');
