// pc.js — v2: computer and tablet layout (window ≥ 700px). On a phone nothing changes.
// Tablet upright (700–999px) and any touch screen: see the «Tablet» block at the end of the file.
// 1) Three columns: menu on the left (Now, Journal, Calendar, Animals, Species, Enclosures, Drugs, More; «+» on top),
//    the chosen list in the middle, the opened card on the right (record, animal, species, enclosure, drug); the open row
//    of the list is highlighted. One header line across all columns, in the colour of the window.
// 2) Forms and menus open as a window in the centre; the «+» menu opens next to the menu button; toasts bottom right.
// 3) Calendar: the month fills the middle (day cells with coloured record chips, up to 3, then «+N»; neighbouring days pale,
//    weekends darker); the right column lists the chosen day; a tap anywhere in a cell opens that day.
// 4) Species, animal and enclosure cards: photo on the right half, name, Latin and data tiles on the left.
// 5) Drugs list in the middle column has a normal list header (no «back to More»).
// 6) Species: the list fills the middle with tiles four in a row, search and a compact «New species» in one row;
//    the species card opens on the right (460px: photo on top, name and data below).

// a phone turned sideways (window under 500px high) keeps the phone layout
const PC_W = 700, isPC = () => innerWidth >= PC_W && innerHeight >= 500 && !isPhoneDev();
const PC_DET = ['card', 'pcard', 'scard', 'rcard', 'dcard'];
const PC_NAV = [['now', 'now', () => L('Teraz', 'Сейчас', 'Now')], ['logs', 'list', () => L('Dziennik', 'Журнал', 'Journal')], ['cal', 'cal', () => L('Kalendarz', 'Календарь', 'Calendar')],
  ['animals', 'bird', () => L('Zwierzęta', 'Животные', 'Animals')], ['species', 'book', () => L('Gatunki', 'Виды', 'Species')], ['places', 'home', () => L('Woliery', 'Вольеры', 'Enclosures')],
  ['drugs', 'pill', () => L('Leki', 'Лекарства', 'Drugs')], ['more', 'grid', () => L('Więcej', 'Ещё', 'More')]];
function pcMark() {
  if (!isPC()) return;
  const sel = st.scr === 'card' ? `[data-ani="${st.ani}"]` : st.scr === 'rcard' ? `[data-rec="${st.rec}"]` : st.scr === 'scard' ? `[data-sp="${st.sp}"]` : st.scr === 'pcard' ? `[data-plc="${st.plc}"]` : '';
  // only the outermost match: a journal row's inner buttons carry the same data-rec and drew small frames inside the big one
  if (sel) document.querySelectorAll('.pc-list ' + sel).forEach(el => { const up = el.parentElement && el.parentElement.closest(sel); if (!up || !up.closest('.pc-list')) el.classList.add('pcsel'); });
}
const pcFixList = (l, h) => l !== 'drugs' ? h : h.replace(/^<div class="cardscr"><div class="topbar">[\s\S]*?<\/div><div class="scroll"><h1 class="sph1"[^>]*>[^<]*<\/h1>/, head(L('Leki', 'Лекарства', 'Drugs')) + '<div class="cardscr"><div class="scroll">');
const _speciesCardPC = speciesCard;
speciesCard = function () {
  const h = _speciesCardPC(); if (!isPC()) return h;
  const a = h.indexOf('<div class="sphero">'); if (a < 0) return h;
  const b = h.indexOf('</div>', a) + 6, c = h.indexOf('<div class="sec"', b); if (c < 0) return h;
  return h.slice(0, a) + `<div class="sptop"><div class="sptxt">${h.slice(b, c)}</div>${h.slice(a, b)}</div>` + h.slice(c);
};
function pcHero() {
  if (!isPC() || !['card', 'pcard'].includes(st.scr)) return;
  const sc = document.querySelector('.pc-det .cardscr .scroll'); if (!sc || sc.querySelector('.pchero')) return;
  const hero = sc.querySelector(':scope > .ahero'); if (!hero) return;
  const facts = hero.nextElementSibling, av = hero.querySelector('.bl-av.big'), txt = hero.querySelector(':scope > div');
  const top = document.createElement('div'); top.className = 'sptop pchero';
  const left = document.createElement('div'); left.className = 'sptxt';
  const ah = document.createElement('div'); ah.className = 'ahero pcah'; if (txt) ah.appendChild(txt); left.appendChild(ah);
  if (facts && facts.matches('dl.bl-facts')) left.appendChild(facts);
  const ph = document.createElement('div'); ph.className = 'sphero';
  if (av) for (const at of av.attributes) if (at.name !== 'class') ph.setAttribute(at.name, at.value);
  const img = av && av.querySelector('img');
  if (img) ph.appendChild(img); else ph.innerHTML = ic(st.scr === 'pcard' ? 'home' : st.scr === 'scard' ? groupIcon(spBy(st.sp)) : groupIcon(spBy(anById(st.ani)?.species_id)), 40) + `<span class="phn">${L('brak zdjęcia', 'нет фото', 'no photo')}</span>`;
  // «Add record» under the photo (right column) instead of a separate row under the facts
  const rt = document.createElement('div'); rt.className = 'pcright'; rt.appendChild(ph);
  const add = sc.querySelector(':scope > .addrec, :scope > .archbar'); if (add) rt.appendChild(add);
  top.append(left, rt); hero.replaceWith(top);
}
function pcCalItems(k, EV) { return (EV.get(k) || []).sort((a, b) => (a.exp ? 1 : 0) - (b.exp ? 1 : 0) || a.r.at - b.r.at); }
function pcCal(hd) {
  const now = new Date(), y = st.cy ?? now.getFullYear(), m = st.cm ?? now.getMonth(), EV = calEvents(), first = (new Date(y, m, 1).getDay() + 6) % 7;
  const rows = Math.ceil((first + new Date(y, m + 1, 0).getDate()) / 7), sel = st.dk || dayKey(Date.now()), tk = dayKey(Date.now());
  const dows = [0, 1, 2, 3, 4, 5, 6].map(i => `<span class="dw">${new Date(2024, 0, 1 + i).toLocaleDateString(LOC(), {weekday: 'short'}).replace('.', '')}</span>`).join('');
  let g = '';
  for (let i = 0; i < rows * 7; i++) {
    const dt = new Date(y, m, 1 - first + i), k = dayKey(dt.getTime()), out = dt.getMonth() !== m;
    g += `<button class="pcd ${out ? 'out' : ''} ${k === tk ? 'today' : ''} ${k === sel ? 'on' : ''} ${i % 7 > 4 ? 'we' : ''}" data-day="${k}"><span class="n">${dt.getDate()}</span>${calDayCounts(EV.get(k))}</button>`;
  }
  const mn = new Date(y, m, 1).toLocaleDateString(LOC(), {month: 'long', year: 'numeric'});
  return `${hd}<div class="pccal"><div class="pccal-top"><h2>${mn.charAt(0).toUpperCase() + mn.slice(1)}</h2><button class="bl-btn icon" data-mon="-1" aria-label="${L('Poprzedni miesiąc', 'Предыдущий месяц', 'Previous month')}">${ic('back', 20, 2.4)}</button><button class="bl-btn icon" data-mon="1" aria-label="${L('Następny miesiąc', 'Следующий месяц', 'Next month')}">${ic('chev', 20, 2.4)}</button></div><div class="pcgrid" style="grid-template-rows:auto repeat(${rows},minmax(0,1fr))">${dows}${g}</div></div>`;
}
function pcDay() {
  const sel = st.dk || dayKey(Date.now()), [sy, sm, sd] = sel.split('-').map(Number), ev = pcCalItems(sel, calEvents());
  const rows = ev.map(e => e.exp ? `<button class="bl-rec g-${e.g} guessrow recbtn" data-rec="${e.r.id}">${badge(e.g, e.icn, 'sm')}<div><b>${L('Spodziewane: ', 'Ожидается: ', 'Expected: ')}${esc(e.label)}</b><span>${esc(recWho(e.r))}</span></div><time></time></button>` : recHTML(e.r)).join('');
  const wd = new Date(sy, sm, sd).toLocaleDateString(LOC(), {weekday: 'long'});
  return `<div class="pc-ehead pcdayh"><b>${wd.charAt(0).toUpperCase() + wd.slice(1)}, ${fDay(new Date(sy, sm, sd).getTime())}</b><span>${ev.length || ''}</span></div><div class="scroll pcdayl"><div class="stack">${rows || `<p class="empty">${L('Brak zdarzeń', 'Событий нет', 'No events')}</p>`}</div></div>`;
}
document.addEventListener('click', e => {
  if (!isPC()) return;
  const d = e.target.closest('.pcd[data-day]'); if (!d) return;
  e.preventDefault(); e.stopImmediatePropagation();
  st.dk = d.dataset.day; if (st.scr !== 'cal') go({scr: 'cal'}); else render();
}, true);
addEventListener('DOMContentLoaded', () => {
  const _scrPC = currentScreen;
  currentScreen = function () {
    if (!isPC()) return _scrPC();
    const s0 = st.scr, det = PC_DET.includes(s0); let listH, detH;
    if (det) {
      const l = st.pcList || 'logs'; st.scr = l;
      try { listH = l === 'drugs' && typeof drugsScreen === 'function' ? pcFixList(l, drugsScreen()) : l === 'cal' ? pcCal(_scrPC().split('<div class="scroll">')[0]) : _scrPC(); } finally { st.scr = s0; }
      detH = _scrPC();
    } else {
      st.pcList = s0; listH = s0 === 'cal' ? pcCal(_scrPC().split('<div class="scroll">')[0]) : pcFixList(s0, _scrPC());
      detH = s0 === 'cal' ? pcDay() : `<div class="pc-ehead"></div><div class="pc-empty"><span class="pc-mark">${ic('bird', 64, 1.6)}</span><p>${L('Wybierz wpis, zwierzę lub kartę z listy', 'Выбери запись, животное или карточку в списке', 'Pick a record, animal or card from the list')}</p></div>`;
    }
    const cur = st.pcList || s0;
    const rail = `<nav class="bl-rail pc-rail"><span class="logo">${ic('bird', 22)}</span>${canWrite() ? `<button class="add" data-fab="1" aria-label="${L('Dodaj wpis', 'Добавить запись', 'Add record')}">${ic('plus', 24, 2.6)}</button>` : ''}${PC_NAV.map(([k, i, l]) => `<button class="ni" data-scr="${k}" ${(({status: 'now', archive: 'animals'})[cur] || cur) === k ? 'aria-current="page"' : ''}>${ic(i, 22)}<span>${l()}</span></button>`).join('')}</nav>`;
    const wide = cur === 'cal';
    return `${rail}<section class="pc-list ${wide ? 'pc-wide' : ''}">${listH}</section><section class="pc-det ${wide ? 'pc-side' : ''}">${detH}</section>`;
  };
  const _renderPC = render; render = function () { _renderPC(); pcMark(); pcHero(); };
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });
});

function pcSpeciesWide() {
  if (!isPC()) return;
  const l = document.querySelector('.pc-list'), d = document.querySelector('.pc-det');
  if (st.pcList === 'species') { if (l) l.classList.add('pc-wide', 'pc-spw'); if (d) d.classList.add('pc-side', 'pc-spd'); }
  // every list (species, animals, enclosures, drugs): search on the left and a compact «New …» button on the right, in one row
  const sc = l && l.querySelector('.scroll'), nb = sc && sc.querySelector(':scope > .newani'), se = sc && sc.querySelector(':scope > .bl-search');
  if (nb && se && !sc.querySelector('.pctool')) {
    const inp = se.querySelector('input'), had = inp && document.activeElement === inp, sel = had ? [inp.selectionStart, inp.selectionEnd] : null;
    const t = document.createElement('div'); t.className = 'pctool'; se.before(t); t.append(se, nb);
    if (had) { inp.focus(); try { inp.setSelectionRange(sel[0], sel[1]); } catch (x) {} }
  }
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); pcSpeciesWide(); }; });
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (min-height: 500px){.pc-spw .stack:has(> [data-sp]){grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}.pc-spw .scroll{padding-left:20px;padding-right:20px}.pc-det.pc-spd{width:460px}.pc-spd .sptop{grid-template-columns:1fr;gap:16px}.pc-spd .sptop .sphero{order:-1}.pctool{display:flex;align-items:stretch;gap:12px;margin:4px 0 16px}.pctool .bl-search{flex:1;margin:0!important;min-height:50px}.pctool .newani{flex:none;width:auto;min-height:50px;margin:0;padding:0 20px 0 8px;gap:10px;border-radius:14px;box-shadow:none;border:1.5px solid color-mix(in srgb, var(--accent) 25%, transparent)}.pctool .newani small,.pctool .newani .sx{display:none}.pctool .newani .bl-av{width:36px;height:36px}.pctool .newani b{font-size:14.5px;white-space:nowrap}.pc-spd .cardscr .scroll,.pc-spd .cardscr .topbar,.pc-spd .cardscr .cbar{padding-left:20px;padding-right:20px}}</style>');

document.head.insertAdjacentHTML('beforeend', '<style>' + '@media (min-width: 700px) and (min-height: 500px) { #shell{max-width:none} .app{flex-direction:row} .app>.bl-nav{display:none} .pc-rail{flex:none;height:100%;overflow:auto;scrollbar-width:none;padding-top:12px} .app{--hdbg:var(--bg);--hdline:var(--line)} #app[data-wt] .app{--hdbg:color-mix(in srgb, var(--tint) 24%, var(--bg));--hdline:color-mix(in srgb, var(--tint) 35%, var(--line))} .pc-list>.hd,.pc-list>.topbar,.pc-det .topbar,.pc-ehead{flex:none;height:64px;min-height:64px;padding-top:0!important;padding-bottom:0!important;box-sizing:border-box;align-items:center;border-bottom:1px solid var(--hdline)!important;background:var(--hdbg)!important} .pc-rail{background:linear-gradient(to bottom, var(--hdbg) 0 63px, var(--hdline) 63px 64px, var(--card) 64px)} .pc-rail .logo{margin:0 auto 22px} .pc-list>.hd h1{font-size:24px} .pc-list>.hd .sub{padding-top:0} .pc-ehead{display:block} .pc-det:has(.pc-ehead){display:flex;flex-direction:column}.pc-det .pc-empty{flex:1;height:auto} .pc-rail .ni{padding:9px 2px;font-size:11px} .pc-rail .ni span{text-align:center} .pc-list{flex:none;width:420px;position:relative;display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--line);background:var(--bg)} .pc-list>.bl-counters{padding:0 12px 10px} .pc-list .scroll{padding-bottom:40px} .pc-list .cardscr{position:relative;inset:auto;flex:1;min-height:0} .pc-det{flex:1;position:relative;min-width:0;background:color-mix(in srgb, var(--bg) 60%, var(--card))} .pc-det .cardscr .scroll,.pc-det .cardscr .topbar,.pc-det .cardscr .cbar{padding-left:max(20px, calc((100% - 760px) / 2));padding-right:max(20px, calc((100% - 760px) / 2))} .pc-det .cardscr .scroll{padding-top:24px;padding-bottom:140px} .pc-list .scroll{padding-top:12px} .pc-list>.hd + :not(.scroll){margin-top:12px} .pc-list .chiprow{overflow:visible;padding:0 12px 4px} .pc-list .chiprow .bl-chips{flex-wrap:wrap;row-gap:8px} .pc-list>.chiprow + .scroll,.pc-list>.bl-counters + .scroll{padding-top:8px} .pc-rail .logo{background:#1e6b4e;color:#fff} .sptop{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;align-items:start;margin-bottom:6px} .sptop .sphero{margin:0;aspect-ratio:4/3} .sptxt .sph1{margin-top:2px} .sptxt .gaps{width:100%} .pchero .pcah{margin:2px 0 14px} .pchero .pcah h1{font-size:26px} .pchero .bl-facts{margin:0} .pc-empty{height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--muted);text-align:center;padding:24px} .pc-empty p{margin:0;max-width:280px;font:600 15px/1.4 var(--font-text)}.pc-mark{display:grid;place-items:center;width:120px;height:120px;border-radius:34px;background:color-mix(in srgb,var(--accent) 10%,var(--soft));color:color-mix(in srgb,var(--accent) 55%,var(--muted));margin-bottom:6px} .pc-list .pcsel{outline:2px solid var(--accent);outline-offset:-2px;border-radius:14px;background:color-mix(in srgb, var(--accent) 8%, var(--card))} .app .scrim,.cardscr .scrim{position:fixed;inset:0} .app .bl-sheet,.app>.bl-sheet:not(.full),.cardscr .bl-sheet,.app .bl-sheet.full,.cardscr .bl-sheet.full{position:fixed;left:50%;right:auto;top:50%;bottom:auto;transform:translate(-50%,-50%);width:min(640px, 92vw);max-height:88vh;border-radius:var(--radius-sheet);padding:14px 20px 20px} .app .bl-sheet.full,.cardscr .bl-sheet.full{height:88vh} .bl-sheet .grip{display:none} .pc-list.pc-wide{flex:1;width:auto} .pc-det.pc-side{flex:none;width:440px;display:flex;flex-direction:column;border-left:0} .pccal{flex:1;display:flex;flex-direction:column;min-height:0;padding:14px 20px 18px} .pccal-top{display:flex;align-items:center;gap:8px;margin-bottom:12px} .pccal-top h2{flex:1;margin:0;font:800 22px/1.2 var(--font-display)} .pccal-top .bl-btn.icon{background:var(--card);box-shadow:var(--shadow-card)} .pcgrid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:16px;overflow:hidden;box-shadow:var(--shadow-card)} .pcgrid .dw{background:var(--card);padding:9px 10px 7px;font:700 11px/1 var(--font-text);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)} .pcd{min-height:0;overflow:hidden;display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:6px;border:0;background:var(--card);color:var(--ink);font:inherit;text-align:left;cursor:pointer} .pcd.we{background:color-mix(in srgb, var(--bg) 45%, var(--card))} .pcd.out{background:color-mix(in srgb, var(--bg) 85%, var(--card))}.pcd.out .n,.pcd.out .cal-counts{opacity:.5} .pcd.on{box-shadow:inset 0 0 0 2px var(--accent)} .pcd .n{flex:none;align-self:flex-start;width:26px;height:26px;border-radius:13px;display:flex;align-items:center;justify-content:center;font:700 13px/1 var(--font-text)} .pcd.today .n{background:var(--fab);color:var(--on-fab)} .pcdayh{display:flex!important;align-items:center;gap:10px;padding:0 18px!important} .pcdayh b{flex:1;font:800 17px/1.2 var(--font-display)}.pcdayh span{font:700 12px/1 var(--font-text);color:var(--muted)} .pcdayl{flex:1;overflow:auto;padding:14px 16px 40px} .toast{left:auto;right:24px;bottom:24px;width:420px} .dial{position:fixed;left:100px;right:auto;top:64px;bottom:auto;width:380px} .app .dialx{position:fixed;left:16px;top:70px;bottom:auto;transform:none} }' + '</style>');
// List and card columns about the same width (journal, Now, animals, enclosures, drugs): the list takes half of the free
// width (at least 400px, at most 960px) instead of a fixed 420px; wide screens (calendar, species) keep their own layout.
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (min-height: 500px){.pc-list:not(.pc-wide){flex:1 1 0;width:auto;min-width:400px;max-width:960px}.pc-det:not(.pc-side){flex:1 1 0}}</style>');
// Choosing a row keeps the list where it was: go() scrolls the first .scroll (the list here) to the top, so the list
// position is put back while the same list stays on the left; only the card on the right starts from the top.
addEventListener('DOMContentLoaded', () => {
  const _goPC = go, listOf = () => PC_DET.includes(st.scr) ? (st.pcList || 'logs') : st.scr;
  go = function (o) {
    if (!isPC()) return _goPC(o);
    const l0 = listOf(), ls = document.querySelector('.pc-list .scroll'), top = ls ? ls.scrollTop : 0, nav0 = JSON.stringify(navOf());
    _goPC(o);
    const ls2 = document.querySelector('.pc-list .scroll'); if (ls2 && listOf() === l0) ls2.scrollTop = top;
    const ds = document.querySelector('.pc-det .scroll'); if (ds && JSON.stringify(navOf()) !== nav0) ds.scrollTop = 0;
  };
});
// «Now» on a computer: the task buttons sit in the row on the right (compact «Give», score 1–5 as small squares, «⋯»)
// instead of the phone's full-width row under the text; on a narrow list they stay under the text (under 540px, or under
// 680px for the 1–5 score row, which needs more room). Column widths come as classes from pcSize() (cw540, cw680, cn430,
// cn640), not from container queries: a size container would also catch the windows opened inside a card (QR, photos)
// and they would no longer be centred on the screen.
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (min-height: 500px){.pc-list.cw540 .bl-task:not(:has(.bl-score)):has(> .acts){grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center}.pc-list.cw540 .bl-task:not(:has(.bl-score))>.bl-badge{align-self:start}.pc-list.cw540 .bl-task:not(:has(.bl-score))>.tt{min-width:0}.pc-list.cw540 .bl-task:not(:has(.bl-score))>.acts{grid-column:3;grid-row:1;margin:0;align-self:center}.pc-list.cw540 .bl-task:not(:has(.bl-score))>.when{grid-column:4;grid-row:1;align-self:start;min-width:34px;text-align:right}.pc-list.cw540 .bl-task:not(:has(.bl-score)) .acts .bl-btn{min-height:40px;height:40px}.pc-list.cw540 .bl-task:not(:has(.bl-score)) .acts .bl-btn.grow{flex:none;padding:0 18px;border-radius:12px;font-size:14px}.pc-list.cw540 .bl-task:not(:has(.bl-score)) .acts .bl-btn.icon{width:40px;border-radius:12px}.pc-list.cw540 .bl-task:not(:has(.bl-score)) .bl-score{flex:none;gap:4px}.pc-list.cw540 .bl-task:not(:has(.bl-score)) .bl-score button{flex:none;width:40px;min-width:0;min-height:40px;height:40px;font-size:15px;border-radius:10px}.pc-list.cw680 .bl-task:has(> .acts){grid-template-columns:auto minmax(0,1fr) auto auto;align-items:center}.pc-list.cw680 .bl-task>.bl-badge{align-self:start}.pc-list.cw680 .bl-task>.tt{min-width:0}.pc-list.cw680 .bl-task>.acts{grid-column:3;grid-row:1;margin:0;align-self:center}.pc-list.cw680 .bl-task>.when{grid-column:4;grid-row:1;align-self:start;min-width:34px;text-align:right}.pc-list.cw680 .bl-task .acts .bl-btn{min-height:40px;height:40px}.pc-list.cw680 .bl-task .acts .bl-btn.grow{flex:none;padding:0 18px;border-radius:12px;font-size:14px}.pc-list.cw680 .bl-task .acts .bl-btn.icon{width:40px;border-radius:12px}.pc-list.cw680 .bl-task .bl-score{flex:none;gap:4px}.pc-list.cw680 .bl-task .bl-score button{flex:none;width:40px;min-width:0;min-height:40px;height:40px;font-size:15px;border-radius:10px}}</style>');
// Computer look for buttons and dialogs (instead of the phone's full-width bars):
// question «Discard changes? / Delete?» — a small window in the middle, buttons on the right; windows — the main button
// on the right at its own width; form bottom bar — «Back» on the left, «Save» on the right; «Add record» in a card,
// «Edit / Delete» in a record, «Add employee» — buttons at their own width; theme and language switches not stretched.
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (min-height: 500px){'
  + '.cfbox{position:fixed;left:50%;right:auto;top:50%;transform:translate(-50%,-50%);width:440px;max-width:92vw;padding:22px 24px 20px;box-sizing:border-box}.cfbox h3{font-size:20px}.cfbox p{margin-bottom:18px}'
  + '.cfbox .bl-row{justify-content:flex-end;gap:8px!important}.cfbox .bl-row .bl-btn{flex:none!important;min-width:110px;min-height:42px;padding:0 20px;border-radius:12px}'
  + '.bl-sheet .bl-btn.solid.wide,.bl-btn.repgo{width:auto;min-width:200px;margin-left:auto;align-self:flex-end;padding:0 28px;min-height:46px;font-size:15px;border-radius:12px}'
  + '.bl-sheet .shfoot{justify-content:space-between}.bl-sheet .shfoot .shback,.bl-sheet .shfoot:has(.shsave) .shback{flex:none;min-width:130px;padding:0 20px;min-height:46px;border-radius:12px}.bl-sheet .shfoot .shsave{flex:none;min-width:200px;margin-left:auto;padding:0 28px;min-height:46px;border-radius:12px}'
  + '.pc-det .addrec{width:auto;min-height:46px;padding:0 26px;font-size:15px;border-radius:12px}'
  + '.pc-det .bl-row:has(> [data-editrec]){justify-content:flex-start}.pc-det .bl-row:has(> [data-editrec]) .bl-btn{flex:none!important;padding:0 18px;min-height:42px}'
  + '.pc-list .scroll > .bl-btn.wide{width:auto;margin-left:auto;padding:0 22px;min-height:46px;border-radius:12px}'
  + '.bl-sheet .bl-row:has(> [data-looksave]){justify-content:flex-end}.bl-sheet .bl-row:has(> [data-looksave]) .bl-btn{flex:none!important;padding:0 22px;min-height:46px;border-radius:12px}'
  + '.pchero .pcright{display:flex;flex-direction:column;gap:12px;min-width:0}.pchero .pcright .addrec{width:100%;margin:0}.pchero .pcright .archbar{margin:0}.pc-det .archacts .bl-btn{min-height:46px;border-radius:12px}'
  // card top: the facts sit at the bottom of the left column, level with «Add record»; every tile the same height
  // (value up to 2 lines, then «…»), the name up to 2 lines — a long name or place does not move anything
  + '.pchero{align-items:stretch}.pchero .sptxt{display:flex;flex-direction:column;min-width:0}.pchero .pcah{min-width:0}.pchero .pcah .splink{max-width:100%}'
  + '.pchero .pcah h1,.pchero .pcah .sfx{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}'
  + '.pchero .bl-facts{margin-top:auto!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-auto-rows:76px;gap:8px}.pchero .bl-facts>div{min-width:0;height:76px;box-sizing:border-box;overflow:hidden}'
  + '.pchero .bl-facts dt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.pchero .bl-facts dd{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:break-word;font-size:14px;line-height:1.3}.pchero .bl-facts .golink dd{padding-right:26px}'
  + '.pc-list .bl-seg{max-width:460px}}</style>');
// Calendar month on a computer: bigger day numbers and counters with icons (the cells have room for them).
// Sizes follow the width of the month itself: big from 820px, middle by default, small under 520px — two counters fit in a row.
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (min-height: 500px){.pcgrid .dw{font-size:12px;padding:10px 10px 8px}.pcd{padding:7px;gap:5px}.pcd .n{width:30px;height:30px;border-radius:15px;font-size:15px}'
  + '.pcgrid .pcd .cal-counts{font-size:14px;gap:6px;row-gap:3px}.pcgrid .pcd .cal-count{gap:2px}.pcgrid .pcd .cal-count svg{width:15px;height:15px}}'
  + '@media (min-width: 700px) and (min-height: 500px){.pccal{container-type:inline-size}'
  + '@container (min-width: 820px){.pcgrid .dw{font-size:12.5px;padding:11px 12px 9px}.pcd{padding:8px;gap:6px}.pcd .n{width:34px;height:34px;border-radius:17px;font-size:16.5px}'
  + '.pcgrid .pcd .cal-counts{font-size:17px;gap:12px;row-gap:4px}.pcgrid .pcd .cal-count{gap:4px}.pcgrid .pcd .cal-count svg{width:18px;height:18px}}'
  + '@container (max-width: 520px){.pcd{padding:6px;gap:4px}.pcd .n{width:28px;height:28px;border-radius:14px;font-size:14px}.pcgrid .pcd .cal-counts{font-size:13px;gap:5px;row-gap:2px}.pcgrid .pcd .cal-count{gap:2px}.pcgrid .pcd .cal-count svg{width:14px;height:14px}}}</style>');
// Tablet. Upright (700–999px): menu on the left, list (~45%) and card (~55%) side by side; card tops in one column
// (photo with «Add record» on top, then name and tiles) whenever the card column is under 640px, also on a landscape tablet;
// calendar day panel and species card narrower, species two in a row; a narrow list shows «New …» as «+» only.
// Touch screens (a tablet either way): buttons, chips, menu items and calendar arrows at least 44px; no hover colours.
document.head.insertAdjacentHTML('beforeend', '<style>@media (hover: hover) and (min-width: 700px) and (min-height: 500px){.pcd:hover{background:color-mix(in srgb, var(--accent) 6%, var(--card))}}'
  + '@media (min-width: 700px) and (min-height: 500px) and (max-width: 999px){.pc-list:not(.pc-wide){flex:45 1 0;min-width:0;max-width:none}.pc-det:not(.pc-side){flex:55 1 0}'
  + '.pc-rail{width:76px}.pc-rail .ni{font-size:10.5px}.pc-list>.hd h1{font-size:21px}'
  + '.pc-det .cardscr .scroll,.pc-det .cardscr .topbar,.pc-det .cardscr .cbar{padding-left:16px;padding-right:16px}'
  + '.pc-det.pc-side{width:300px}.pc-det.pc-spd{width:340px}.pc-spw .stack:has(> [data-sp]){grid-template-columns:repeat(2,minmax(0,1fr))}'
  + '.pctool .newani b{font-size:13.5px}.toast{width:min(420px, 90vw)}}'
  + '@media (min-width: 700px) and (min-height: 500px){.pc-det.cn640 .sptop,.pc-det.cn640 .pchero{grid-template-columns:minmax(0,1fr);gap:16px}.pc-det.cn640 .sptop .sphero,.pc-det.cn640 .pchero .pcright{order:-1}.pc-det.cn640 .pchero .bl-facts{margin-top:0!important}'
  + '.pc-list.cn430 .pctool .newani b{display:none}.pc-list.cn430 .pctool .newani{padding:0 6px}}'
  + '@media (pointer: coarse) and (min-width: 700px) and (min-height: 500px){.pc-rail .ni{min-height:58px}.bl-btn{min-height:44px}.bl-btn.icon{min-width:44px;min-height:44px}.bl-chip{min-height:40px}'
  + '.cfbox .bl-row .bl-btn,.bl-task .acts .bl-btn,.pc-det .bl-row:has(> [data-editrec]) .bl-btn{min-height:46px;height:auto}.bl-task .bl-score button{width:44px;height:44px;min-height:44px}.bl-task .acts .bl-btn.icon{width:44px}'
  + '.pccal-top .bl-btn.icon{width:46px;height:46px}.tgl{min-width:40px;min-height:40px}.pc-list .bl-who,.pc-list .bl-rec,.pc-list .bl-task{min-height:56px}}</style>');
// Calendar on a computer (≥ 1000px): the month and the day list share the width half and half (species keep their own layout).
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 1000px) and (min-height: 500px){.pc-list.pc-wide:not(.pc-spw){flex:1 1 0;min-width:0}.pc-det.pc-side:not(.pc-spd){flex:1 1 0;width:auto;min-width:0}}</style>');
// Column width classes for the rules above (measured after every render and on resize).
function pcSize() {
  if (!isPC()) return; const l = document.querySelector('.pc-list'), d = document.querySelector('.pc-det');
  if (l) { const w = l.clientWidth; l.classList.toggle('cw540', w >= 540); l.classList.toggle('cw680', w >= 680); l.classList.toggle('cn430', w <= 430); }
  if (d) d.classList.toggle('cn640', d.clientWidth <= 640);
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); pcSize(); }; });
addEventListener('resize', pcSize);
// Tablet upright: the calendar month on top across the whole width, the list of the chosen day under it.
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (max-width: 999px) and (min-height: 500px){'
  + '.app:has(> .pc-list.pc-wide:not(.pc-spw)){display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-rows:minmax(0,11fr) minmax(0,9fr)}'
  + '.app:has(> .pc-list.pc-wide:not(.pc-spw)) > .pc-rail{grid-column:1;grid-row:1 / 3}'
  + '.app > .pc-list.pc-wide:not(.pc-spw){grid-column:2;grid-row:1;min-height:0;border-right:0;border-bottom:1px solid var(--line)}'
  + '.app > .pc-det.pc-side:not(.pc-spd){grid-column:2;grid-row:2;width:auto;min-height:0}}</style>');
// Going to another screen closes the side sheets that belong to the old one (owner, 21.12.2026: a staff card stayed open on the right
// after switching to «Teraz»); forms with unsaved input (add / edit) are left alone — they ask before closing.
addEventListener('DOMContentLoaded', () => {
  const _goPc = go;
  go = function (o) {
    if (o && o.scr && o.scr !== st.scr) { st.uform = null; st.ucred = null; st.msheet = ''; st.wmenu = null; st.tmenu = null; st.eup = null; st.rform = null; }
    return _goPc.apply(this, arguments);
  };
});
