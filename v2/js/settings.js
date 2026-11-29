// settings.js — v2: site settings set by the admin, the same for everyone (table app_settings, key 'look').
// «More» → «Site settings» (admin only): colours of the species name in records (journal, calendar, cards) and of the
// calendar counters (records / expected: icon and number). Ready colours that follow the light / dark theme, or any own
// colour. Saved for everyone; others get it at once (realtime). Without the table the defaults are used.
// Default species name colour: orange (owner's request).

const LOOK_C = [['green', L('Zielony', 'Зелёный', 'Green'), 'var(--accent)'], ['orange', L('Pomarańczowy', 'Оранжевый', 'Orange'), 'var(--look-orange)'], ['brown', L('Brązowy', 'Коричневый', 'Brown'), 'var(--breed)'],
  ['red', L('Czerwony', 'Красный', 'Red'), 'var(--health)'], ['violet', L('Fioletowy', 'Фиолетовый', 'Violet'), 'var(--obs)'], ['teal', L('Morski', 'Морской', 'Teal'), 'var(--keep)'], ['blue', L('Niebieski', 'Синий', 'Blue'), 'var(--dept)'], ['ink', L('Jak tekst', 'Как текст', 'Like text'), 'var(--ink)']];
const LOOK_F = () => [['sp', L('Nazwa gatunku we wpisach', 'Название вида в записях', 'Species name in records'), L('dziennik, kalendarz, karty', 'журнал, календарь, карточки', 'journal, calendar, cards'), 'orange'],
  ['recIcon', L('Kalendarz: ikona wpisów', 'Календарь: значок записей', 'Calendar: records icon'), '', 'teal'], ['recNum', L('Kalendarz: liczba wpisów', 'Календарь: число записей', 'Calendar: records number'), '', 'teal'],
  ['expIcon', L('Kalendarz: ikona spodziewanych', 'Календарь: значок ожидаемых', 'Calendar: expected icon'), '', 'brown'], ['expNum', L('Kalendarz: liczba spodziewanych', 'Календарь: число ожидаемых', 'Calendar: expected number'), '', 'green']];
const LOOK_DEF = () => Object.fromEntries(LOOK_F().map(f => [f[0], f[3]]));
const lookOk = v => typeof v === 'string' && (LOOK_C.some(c => c[0] === v) || /^#[0-9a-f]{6}$/i.test(v));
const lookCss = v => { const c = LOOK_C.find(x => x[0] === v); return c ? c[2] : v; };
let LOOK = (() => { try { return JSON.parse(store.get('v2look') || 'null'); } catch (x) { return null; } })();
const lookVal = () => { const d = LOOK_DEF(), v = LOOK && typeof LOOK === 'object' ? LOOK : {}; for (const k in d) if (lookOk(v[k])) d[k] = v[k]; return d; };
function lookApply() {
  const v = lookVal(); let el = document.getElementById('lookcss');
  if (!el) { el = document.createElement('style'); el.id = 'lookcss'; document.head.appendChild(el); }
  el.textContent = `:root,[data-theme=light]{--look-orange:#c2410c}[data-theme=dark]{--look-orange:#fb923c}`
    + `#app .bl-rec .spn,#app .guessrow .spn{color:${lookCss(v.sp)}}`
    + `#app .cal-count.recorded{color:${lookCss(v.recNum)}}#app .cal-count.recorded svg{color:${lookCss(v.recIcon)}}`
    + `#app .cal-count.expected{color:${lookCss(v.expNum)}}#app .cal-count.expected svg{color:${lookCss(v.expIcon)}}`;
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
  const row = `<button class="mrow" data-msheet="look"><span class="mic2">${ic('pen', 20)}</span><span class="mt"><b>${L('Ustawienia strony', 'Настройки сайта', 'Site settings')}</b><small>${L('kolory — dla wszystkich', 'цвета — для всех', 'colours — for everyone')}</small></span><span class="chev">${ic('chev', 16, 2.4)}</span></button>`;
  return h.slice(0, i) + row + h.slice(i);
};
const _mSheetLook = mSheet;
mSheet = function () {
  if (st.msheet !== 'look') return _mSheetLook();
  if (!isAdmin()) { st.msheet = ''; return ''; }
  const d = st.look || (st.look = {v: lookVal(), busy: 0, err: ''}), v = d.v, c = k => lookCss(v[k]);
  const sw = k => `<div class="lksw">${LOOK_C.map(([id, l, css]) => `<button class="lkc" data-lk="${k}" data-lv="${id}" aria-pressed="${v[k] === id}" aria-label="${l}" title="${l}" style="background:${css}"></button>`).join('')}<label class="lkc own ${/^#/.test(v[k]) ? 'on' : ''}" title="${L('Własny kolor', 'Свой цвет', 'Own colour')}" style="${/^#/.test(v[k]) ? `background:${v[k]}` : ''}">${/^#/.test(v[k]) ? '' : '+'}<input type="color" data-lkc="${k}" value="${/^#/.test(v[k]) ? v[k] : '#c2410c'}"></label></div>`;
  const prev = `<div class="lkprev"><div class="lkrec"><b>${L('Spodziewane wyklucie', 'Ожидается выклев', 'Expected hatching')}</b><span><em style="color:${c('sp')}">${L('Bażanciak zielonoszyi', 'Bażanciak zielonoszyi', 'Bażanciak zielonoszyi')}</em> · ${L('samica', 'самка', 'female')}</span></div>
    <div class="lkcell"><b>11</b><span class="cal-counts"><span class="cal-count" style="color:${c('recNum')}"><span style="color:${c('recIcon')}">${ic('clipboard', 12, 2.3)}</span>2</span><span class="cal-count" style="color:${c('expNum')}"><span style="color:${c('expIcon')}">${ic('clock', 12, 2.3)}</span>1</span></span></div></div>`;
  return `<div class="scrim" data-close="msheet"></div><div class="bl-sheet full lksh"><div class="grip"></div><div class="head"><h3>${ic('pen', 20)}${L('Ustawienia strony', 'Настройки сайта', 'Site settings')}</h3><button class="bl-x" data-close="msheet">${ic('x', 18)}</button></div><div class="shbody">
  <p class="tip">${L('Zmiany zobaczą wszyscy użytkownicy.', 'Изменения увидят все пользователи.', 'All users will see the changes.')}</p>${prev}
  <div class="msec">${L('Kolory', 'Цвета', 'Colours')}</div>
  ${LOOK_F().map(([k, l, sub]) => `<div class="lkrow"><div class="lkh"><b>${l}</b>${sub ? `<small>${sub}</small>` : ''}</div>${sw(k)}</div>`).join('')}
  ${d.err ? `<p class="err">${esc(d.err)}</p>` : ''}
  <div class="bl-row" style="gap:8px;margin-top:6px"><button class="bl-btn" style="flex:1" data-lookreset="1">${L('Domyślne', 'По умолчанию', 'Defaults')}</button><button class="bl-btn solid" style="flex:2;background:var(--fab);color:var(--on-fab)" data-looksave="1" ${d.busy ? 'disabled' : ''}>${d.busy ? L('Zapisuję…', 'Сохраняю…', 'Saving…') : L('Zapisz dla wszystkich', 'Сохранить для всех', 'Save for everyone')}</button></div></div></div>`;
};
document.addEventListener('click', async e => {
  const t = e.target;
  if (t.closest('[data-msheet="look"]')) { st.look = null; return; } // main.js opens the window
  if (st.msheet !== 'look' || !st.look) return;
  const stop = () => { e.preventDefault(); e.stopImmediatePropagation(); }, d = st.look;
  const b = t.closest('[data-lk]'); if (b) { stop(); d.v[b.dataset.lk] = b.dataset.lv; return render(); }
  if (t.closest('[data-lookreset]')) { stop(); d.v = LOOK_DEF(); return render(); }
  if (t.closest('[data-looksave]')) { stop(); if (d.busy) return; d.busy = 1; d.err = ''; render();
    try { await lookSave(Object.assign({}, d.v)); st.msheet = ''; st.look = null; toast(L('Zapisano dla wszystkich', 'Сохранено для всех', 'Saved for everyone')); }
    catch (x) { d.busy = 0; d.err = errText(x); }
    return render(); }
}, true);
document.addEventListener('change', e => { const i = e.target.closest && e.target.closest('[data-lkc]'); if (!i || !st.look) return; if (/^#[0-9a-f]{6}$/i.test(i.value)) { st.look.v[i.dataset.lkc] = i.value.toLowerCase(); render(); } });
document.head.insertAdjacentHTML('beforeend', '<style>.lksh .shbody{display:flex;flex-direction:column;gap:10px}.lkprev{display:flex;gap:10px;align-items:stretch}.lkrec{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px;padding:12px 14px;border-radius:16px;border:1.5px dashed var(--breed);background:var(--card)}.lkrec b{font:700 15px/1.2 var(--font-text);color:var(--ink)}.lkrec span{font:500 13.5px/1.3 var(--font-text);color:var(--ink-2)}.lkrec em{font-style:normal;font-weight:600}'
  + '.lkcell{flex:none;width:84px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border-radius:14px;background:var(--card);border:1px solid var(--line)}.lkcell b{font:700 18px/1 var(--font-text);color:var(--ink)}.lkcell .cal-counts{font-size:13px;gap:6px}.lkcell .cal-count{gap:2px}.lkcell svg{width:12px;height:12px;display:block}'
  + '.lkrow{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:16px;background:var(--card);border:1px solid var(--line)}.lkh b{display:block;font:700 14px/1.25 var(--font-text);color:var(--ink)}.lkh small{font:500 12px/1.3 var(--font-text);color:var(--muted)}'
  + '.lksw{display:flex;flex-wrap:wrap;gap:6px}.lkc{position:relative;width:30px;height:30px;border-radius:50%;border:2px solid var(--card);box-shadow:0 0 0 1.5px var(--line);cursor:pointer;padding:0}.lkc[aria-pressed=true],.lkc.own.on{box-shadow:0 0 0 2.5px var(--ink)}'
  + '.lkc.own{display:flex;align-items:center;justify-content:center;background:var(--soft);color:var(--ink);font:700 18px/1 var(--font-text)}.lkc.own input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}</style>');
