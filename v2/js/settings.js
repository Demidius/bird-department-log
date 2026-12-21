// settings.js — v2: site settings set by the admin, the same for everyone (table app_settings, key 'look').
// «More» → «Site settings» (admin only): colours of species names, enclosure names and drug names (one colour each,
// everywhere in the app) and of the calendar counters (records / expected: icon and number). Ready colours that follow the light / dark theme, or any own
// colour. Saved for everyone; others get it at once (realtime). Without the table the defaults are used.
// Default species name colour: orange (owner's request); enclosures blue, drugs violet.
// Names are coloured after every render: text of the screen is searched for the names of species (all languages and Latin),
// enclosures and drugs (also drugs named only in records); not inside fields, pressed buttons, PDF / QR documents.
// Choice lists: when a row of single-choice buttons turns into a drop-down (LOOK_N: count and label length), see select.js.
// Per user (this device): the animal card list «In the same enclosure» folds; folded by default; one state for all cards
// (opened once → open everywhere, closed → closed everywhere); kept under v2mates-<user id>.

const LOOK_C = [['green', L('Zielony', 'Зелёный', 'Green'), 'var(--accent)'], ['orange', L('Pomarańczowy', 'Оранжевый', 'Orange'), 'var(--look-orange)'], ['brown', L('Brązowy', 'Коричневый', 'Brown'), 'var(--breed)'],
  ['red', L('Czerwony', 'Красный', 'Red'), 'var(--health)'], ['violet', L('Fioletowy', 'Фиолетовый', 'Violet'), 'var(--obs)'], ['teal', L('Morski', 'Морской', 'Teal'), 'var(--keep)'], ['blue', L('Niebieski', 'Синий', 'Blue'), 'var(--dept)'], ['ink', L('Jak tekst', 'Как текст', 'Like text'), 'var(--ink)']];
const LOOK_F = () => [['sp', L('Nazwy gatunków', 'Названия видов', 'Species names'), L('wszędzie: dziennik, kalendarz, karty, listy', 'везде: журнал, календарь, карточки, списки', 'everywhere: journal, calendar, cards, lists'), 'orange'],
  ['pl', L('Nazwy wolier', 'Названия вольеров', 'Enclosure names'), L('wszędzie', 'везде', 'everywhere'), 'blue'], ['dr', L('Nazwy leków', 'Названия лекарств', 'Drug names'), L('wszędzie', 'везде', 'everywhere'), 'violet'],
  ['recIcon', L('Kalendarz: ikona wpisów', 'Календарь: значок записей', 'Calendar: records icon'), '', 'teal'], ['recNum', L('Kalendarz: liczba wpisów', 'Календарь: число записей', 'Calendar: records number'), '', 'teal'],
  ['expIcon', L('Spodziewane zdarzenia (zegar i liczba)', 'Ожидаемые события (часы и число)', 'Expected events (clock and count)'), '', 'brown']];
// Choice lists (select.js): a row of single-choice buttons becomes a drop-down list when it has more than ddMax items
// or any item is longer than ddLen characters. [default, min, max]
const LOOK_N = {ddMax: [10, 3, 20], ddLen: [25, 10, 60]};
const LOOK_DEF = () => Object.assign(Object.fromEntries(LOOK_F().map(f => [f[0], f[3]])), Object.fromEntries(Object.entries(LOOK_N).map(([k, n]) => [k, n[0]])));
const lookOk = v => typeof v === 'string' && (LOOK_C.some(c => c[0] === v) || /^#[0-9a-f]{6}$/i.test(v));
const lookCss = v => { const c = LOOK_C.find(x => x[0] === v); return c ? c[2] : v; };
let LOOK = (() => { try { return JSON.parse(store.get('v2look') || 'null'); } catch (x) { return null; } })();
const lookVal = () => { const d = LOOK_DEF(), v = LOOK && typeof LOOK === 'object' ? LOOK : {};
  for (const k in d) if (LOOK_N[k] ? Number.isInteger(v[k]) && v[k] >= LOOK_N[k][1] && v[k] <= LOOK_N[k][2] : lookOk(v[k])) d[k] = v[k];
  return d; };
function lookApply() {
  const v = lookVal(); let el = document.getElementById('lookcss');
  if (!el) { el = document.createElement('style'); el.id = 'lookcss'; document.head.appendChild(el); }
  el.textContent = `:root,[data-theme=light]{--look-orange:#c2410c}[data-theme=dark]{--look-orange:#fb923c}`
    + `#app{--look-sp:${lookCss(v.sp)};--look-dr:${lookCss(v.dr)}}#app .spn,#app .nm-sp{color:${lookCss(v.sp)}}#app .nm-pl{color:${lookCss(v.pl)}}#app .nm-dr{color:${lookCss(v.dr)}}`
    + `#app .cal-count.recorded{color:${lookCss(v.recNum)}}#app .cal-count.recorded svg{color:${lookCss(v.recIcon)}}`
    + `#app .cal-count.expected{color:${lookCss(v.expIcon)}}`;
}
lookApply();
LOAD.app_settings = async () => {
  try { const {data, error} = await sb.from('app_settings').select('key, value'); if (error) return;
    const r = (data || []).find(x => x.key === 'look'); LOOK = r && r.value && typeof r.value === 'object' ? r.value : null;
    store.set('v2look', JSON.stringify(LOOK)); lookApply(); } catch (x) {}
};
async function lookSave(v) {
  const {data, error} = await sb.from('app_settings').update({value: v}).eq('key', 'look').select();
  if (error) throw error;
  if (!data || !data.length) { const r = await sb.from('app_settings').insert({key: 'look', value: v}).select(); if (r.error) throw r.error; }
  LOOK = v; store.set('v2look', JSON.stringify(v)); lookApply();
}

/* «More» row (admin) and the window */
const _moreScreenLook = moreScreen;
moreScreen = function () {
  const h = _moreScreenLook(); if (!isAdmin()) return h;
  const i = h.indexOf('<button class="mrow " data-old="1"'); if (i < 0) return h;
  const row = `<button class="mrow" data-msheet="look"><span class="mic2">${ic('pen', 20)}</span><span class="mt"><b>${L('Ustawienia strony', 'Настройки сайта', 'Site settings')}</b><small>${L('kolory i listy wyboru — dla wszystkich', 'цвета и списки выбора — для всех', 'colours and choice lists — for everyone')}</small></span><span class="chev">${ic('chev', 16, 2.4)}</span></button>`;
  return h.slice(0, i) + row + h.slice(i);
};
const _mSheetLook = mSheet;
mSheet = function () {
  if (st.msheet !== 'look') return _mSheetLook();
  if (!isAdmin()) { st.msheet = ''; return ''; }
  const d = st.look || (st.look = {v: lookVal(), templates: scCatalog().filter(s => typeof s === 'object'), busy: 0, err: ''}), v = d.v, c = k => lookCss(v[k]);
  const sw = k => `<div class="lksw">${LOOK_C.map(([id, l, css]) => `<button class="lkc" data-lk="${k}" data-lv="${id}" aria-pressed="${v[k] === id}" aria-label="${l}" title="${l}" style="background:${css}"></button>`).join('')}<label class="lkc own ${/^#/.test(v[k]) ? 'on' : ''}" title="${L('Własny kolor', 'Свой цвет', 'Own colour')}" style="${/^#/.test(v[k]) ? `background:${v[k]}` : ''}">${/^#/.test(v[k]) ? '' : '+'}<input type="color" data-lkc="${k}" value="${/^#/.test(v[k]) ? v[k] : '#c2410c'}"></label></div>`;
  const prev = `<div class="lkprev"><div class="lkrec"><b>${L('Spodziewane wyklucie', 'Ожидается выклев', 'Expected hatching')}</b><span><em style="color:${c('sp')}">Bażanciak zielonoszyi</em> · ${L('samica', 'самка', 'female')}</span><span><em style="color:${c('pl')}">Woliera 4</em> · <em style="color:${c('dr')}">Meloksykam</em></span></div>
    <div class="lkcell"><b>11</b><span class="cal-counts"><span class="cal-count" style="color:${c('recNum')}"><span style="color:${c('recIcon')}">${ic('clipboard', 12, 2.3)}</span>2</span><span class="cal-count" style="color:${c('expIcon')}">${ic('clock', 12, 2.3)}1</span></span></div></div>`;
  return `<div class="scrim" data-close="msheet"></div><div class="bl-sheet full lksh"><div class="grip"></div><div class="head"><h3>${ic('pen', 20)}${L('Ustawienia strony', 'Настройки сайта', 'Site settings')}</h3><button class="bl-x" data-close="msheet">${ic('x', 18)}</button></div><div class="shbody">
  <p class="tip">${L('Zmiany zobaczą wszyscy użytkownicy.', 'Изменения увидят все пользователи.', 'All users will see the changes.')}</p>${prev}
  <div class="msec">${L('Kolory', 'Цвета', 'Colours')}</div>
  ${LOOK_F().map(([k, l, sub]) => `<div class="lkrow"><div class="lkh"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</div>${sw(k)}</div>`).join('')}
  <div class="msec">${L('Listy wyboru', 'Списки выбора', 'Choice lists')}</div>
  <p class="tip">${L(`Przyciski wyboru zamieniają się w rozwijaną listę z wyszukiwaniem, gdy jest ich więcej niż ${v.ddMax} albo któryś jest dłuższy niż ${v.ddLen} znaków.`, `Кнопки выбора превращаются в выпадающий список с поиском, если их больше ${v.ddMax} или какая-то длиннее ${v.ddLen} символов.`, `Choice buttons turn into a drop-down list with search when there are more than ${v.ddMax} of them or one is longer than ${v.ddLen} characters.`)}</p>
  ${[['ddMax', L('Najwięcej przycisków', 'Максимум кнопок', 'Most buttons'), L('więcej — rozwijana lista', 'больше — выпадающий список', 'more — drop-down list')], ['ddLen', L('Najdłuższy przycisk, znaków', 'Самая длинная кнопка, символов', 'Longest button, characters'), L('dłuższy — rozwijana lista', 'длиннее — выпадающий список', 'longer — drop-down list')]].map(([k, l, sub]) => `<div class="lkrow lknum"><div class="lkh"><b>${l}</b><small>${sub}</small></div><div class="lkstep"><button class="bl-btn icon" data-lkn="${k}" data-step="-1" ${v[k] <= LOOK_N[k][1] ? 'disabled' : ''} aria-label="−">−</button><b>${v[k]}</b><button class="bl-btn icon" data-lkn="${k}" data-step="1" ${v[k] >= LOOK_N[k][2] ? 'disabled' : ''} aria-label="+">+</button></div></div>`).join('')}
  ${scEditor(d)}
  ${d.err ? `<p class="err">${esc(d.err)}</p>` : ''}
  <div class="bl-row" style="gap:8px;margin-top:6px"><button class="bl-btn" style="flex:1" data-lookreset="1">${L('Domyślne', 'По умолчанию', 'Defaults')}</button><button class="bl-btn solid" style="flex:2;background:var(--fab);color:var(--on-fab)" data-looksave="1" ${d.busy ? 'disabled' : ''}>${d.busy ? L('Zapisuję…', 'Сохраняю…', 'Saving…') : L('Zapisz dla wszystkich', 'Сохранить для всех', 'Save for everyone')}</button></div></div></div>`;
};
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-msheet="look"]')) { st.look = null; return; } // main.js opens the window
  if (st.msheet !== 'look' || !st.look) return;
  const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); }, d = st.look;
  const sc = t.closest('[data-sc-admin]');
  if (sc) { stop(); if (!d.busy && isAdmin()) scAdmin(d,sc); return render(); }
  const b = t.closest('[data-lk]'); if (b) { stop(); d.v[b.dataset.lk] = b.dataset.lv; return render(); }
  const n = t.closest('[data-lkn]'); if (n) { stop(); const k = n.dataset.lkn, [, lo, hi] = LOOK_N[k]; d.v[k] = Math.min(hi, Math.max(lo, d.v[k] + +n.dataset.step)); return render(); }
  if (t.closest('[data-lookreset]')) { stop(); d.v = LOOK_DEF(); return render(); }
  if (t.closest('[data-looksave]')) { stop(); if (d.busy || !isAdmin()) return; if (d.scDraft && !scAdmin(d)) return render(); d.busy = 1; d.err = ''; render();
    try { await lookSave({...d.v, scales:d.templates}); st.msheet = ''; st.look = null; toast(L('Zapisano dla wszystkich', 'Сохранено для всех', 'Saved for everyone')); }
    catch (x) { d.busy = 0; d.err = errText(x); }
    return render(); }
}, true);
document.addEventListener('change', e => { const i = e.target.closest && e.target.closest('[data-lkc]'); if (!i || !st.look) return; if (/^#[0-9a-f]{6}$/i.test(i.value)) { st.look.v[i.dataset.lkc] = i.value.toLowerCase(); render(); } });
document.head.insertAdjacentHTML('beforeend', '<style>.lksh .shbody{display:flex;flex-direction:column;gap:10px}.lkprev{display:flex;gap:10px;align-items:stretch}.lkrec{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;padding:12px 14px;border-radius:16px;border:1.5px dashed var(--breed);background:var(--card)}.lkrec b{font:700 15px/1.2 var(--font-text);color:var(--ink)}.lkrec span{font:500 13.5px/1.3 var(--font-text);color:var(--ink-2)}.lkrec em{font-style:normal;font-weight:600}.nmc{font-style:inherit}'
  + '.lkcell{flex:none;width:84px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border-radius:14px;background:var(--card);border:1px solid var(--line)}.lkcell b{font:700 18px/1 var(--font-text);color:var(--ink)}.lkcell .cal-counts{font-size:13px;gap:6px}.lkcell .cal-count{gap:2px}.lkcell svg{width:12px;height:12px;display:block}'
  + '.lkrow{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:16px;background:var(--card);border:1px solid var(--line)}.lkh b{display:block;font:700 14px/1.25 var(--font-text);color:var(--ink)}.lkh small{font:500 12px/1.3 var(--font-text);color:var(--muted)}'
  + '.lknum{flex-direction:row;align-items:center;justify-content:space-between;gap:12px}.lkstep{display:flex;align-items:center;gap:10px;flex:none}.lkstep b{min-width:2ch;text-align:center;font:700 17px/1 var(--font-text)}.lkstep .bl-btn{font-size:20px}.lksw{display:flex;flex-wrap:wrap;gap:6px}.lkc{position:relative;width:30px;height:30px;border-radius:50%;border:2px solid var(--card);box-shadow:0 0 0 1.5px var(--line);cursor:pointer;padding:0}.lkc[aria-pressed=true],.lkc.own.on{box-shadow:0 0 0 2.5px var(--ink)}'
  + '.lkc.own{display:flex;align-items:center;justify-content:center;background:var(--soft);color:var(--ink);font:700 18px/1 var(--font-text)}.lkc.own input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}</style>');

/* colouring of names after every render */
let NM = {sig: '', re: null, map: null};
const nmEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function nmIndex() {
  const sp = [...D.sp.values()], pl = D.pl || [], dr = (typeof D.dr !== 'undefined' && D.dr) || [];
  const sig = [lang, sp.length, pl.length, dr.length, D.rec.length, sp.map(s => s.updated_at).join(), pl.map(p => p.updated_at).join(), dr.map(d => d.updated_at).join()].join('|');
  if (sig === NM.sig) return NM;
  const map = new Map(), add = (n, k) => { n = String(n || '').trim(); if (n.length >= 3 && !map.has(n.toLowerCase())) map.set(n.toLowerCase(), k); };
  for (const d of dr) add(d.name, 'dr');
  for (const r of D.rec) if (r.f && r.f.drug) add(r.f.drug, 'dr');
  for (const p of pl) { add(plName(p), 'pl'); add(p.name, 'pl'); for (const n of p.names || []) add(n.v, 'pl'); }
  for (const s of sp) { add(spName(s), 'sp'); for (const k of ['name_pl', 'name_ru', 'name_en', 'latin']) add(s[k], 'sp'); }
  const keys = [...map.keys()].sort((a, b) => b.length - a.length);
  NM = {sig, map, re: keys.length ? new RegExp(`(?<![\\p{L}\\p{N}])(${keys.map(nmEsc).join('|')})(?![\\p{L}\\p{N}])`, 'giu') : null};
  return NM;
}
const NM_SKIP = 'script,style,textarea,input,select,option,svg,[contenteditable],.nmc,.spn,.repdoc,.qrlab,.lkprev,[aria-pressed="true"],.bl-btn.solid,.repgo,.cal-counts';
function nmColor() {
  const root = document.getElementById('app'); if (!root || st.gate !== 'app') return;
  const {re, map} = nmIndex(); if (!re) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), list = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (n.nodeValue.length < 3) continue; re.lastIndex = 0; if (re.test(n.nodeValue) && !(n.parentElement && n.parentElement.closest(NM_SKIP))) list.push(n); }
  for (const n of list) {
    const t = n.nodeValue, f = document.createDocumentFragment(); let i = 0; re.lastIndex = 0;
    for (let m = re.exec(t); m; m = re.exec(t)) {
      if (m.index > i) f.appendChild(document.createTextNode(t.slice(i, m.index)));
      const s = document.createElement('span'); s.className = 'nmc nm-' + (map.get(m[0].toLowerCase()) || 'sp'); s.textContent = m[0]; f.appendChild(s); i = m.index + m[0].length;
    }
    if (i < t.length) f.appendChild(document.createTextNode(t.slice(i)));
    n.parentNode.replaceChild(f, n);
  }
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); queueMicrotask(nmColor); }; });

/* animal card: «In the same enclosure» folds (per user, one state for all cards) */
const matesKey = () => 'v2mates-' + (me || '');
const matesOpen = () => store.get(matesKey()) === '1';
const _animalCardMates = animalCard;
animalCard = function () {
  let h = _animalCardMates();
  const t = `<div class="sec"><span>${L('W tej samej wolierze', 'В том же вольере', 'In the same enclosure')}</span>`, i = h.indexOf(t); if (i < 0) return h;
  const j = h.indexOf('</div>', i), k = h.indexOf('<div class="stack">', j); if (j < 0 || k !== j + 6) return h;
  const open = matesOpen(), sec = h.slice(i, j).replace('<div class="sec">', `<div class="sec secfold" data-matesfold="1" role="button" tabindex="0" aria-expanded="${open}"><span class="fchev">${ic('chev', 16, 2.6)}</span>`);
  return h.slice(0, i) + sec + `</div><div class="stack matesl"${open ? '' : ' hidden'}>` + h.slice(k + 19);
};
document.addEventListener('click', e => { if (!e.target.closest('[data-matesfold]')) return; e.preventDefault(); e.stopImmediatePropagation(); store.set(matesKey(), matesOpen() ? '0' : '1'); render(); }, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest && e.target.closest('[data-matesfold]')) { e.preventDefault(); e.target.click(); } });
document.head.insertAdjacentHTML('beforeend', '<style>.secfold{align-items:center;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}.secfold>span:nth-child(2){flex:1}.secfold .fchev{flex:none;display:flex;align-items:center;margin:0 6px 0 -2px;color:var(--muted);transform:rotate(90deg);transition:transform .15s}.secfold[aria-expanded=false] .fchev{transform:none}.matesl[hidden]{display:none}</style>');
