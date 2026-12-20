// reports.js — v2: e-mail reports of the journal (admin only). «Więcej» → «Raporty e-mail» (scr 'reports'): list of reports,
// «New report» → sheet: address, departments, what to include, how often (every day / week / month), hour, language, on / off,
// «Send a test now». Table public.report_subs (admins only, RLS); the Edge Function «report» (pg_cron every hour) sends each
// report at its hour for the interval since the previous scheduled cutoff by SMTP and writes last_sent / last_error.
// Types of information (f.k → type): health, move (arrival / departure), obs, breed, feed, keep, dept.
const RP_TYPES = () => [['health', L('Zdrowie i leczenie', 'Здоровье и лечение', 'Health and treatment'), 'cross'],
  ['move', L('Przybycia i wyjścia ze stanu', 'Поступления и выбытия', 'Arrivals and departures'), 'plus'],
  ['obs', L('Obserwacje', 'Наблюдения', 'Observations'), 'eye'],
  ['breed', L('Rozród', 'Размножение', 'Breeding'), 'egg'],
  ['feed', L('Karmienie i dieta', 'Кормление и диета', 'Feeding and diet'), 'bowl'],
  ['keep', L('Utrzymanie i przeniesienia', 'Содержание и перемещения', 'Care and transfers'), 'home'],
  ['dept', L('Wpisy działu', 'Записи отдела', 'Department notes'), 'pen']];
const rpType = k => ['arrive', 'leave'].includes(k) ? 'move' : ['fed', 'feed', 'feed_given', 'feed_end', 'diet'].includes(k) ? 'feed' : kGroup(k);
const RP_FREQ = () => [['day', L('Codziennie', 'Каждый день', 'Every day')], ['week', L('Co tydzień', 'Раз в неделю', 'Every week')], ['month', L('Co miesiąc', 'Раз в месяц', 'Every month')]];
const RP_WD = () => LA(['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'], ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
const RP = {on: false, list: []};
LOAD.report_subs = async () => { // never breaks loading: not an admin or no table yet → the screen is hidden
  try { const r = await sb.from('report_subs').select('*').order('created_at', {ascending: true}); RP.on = !r.error; RP.list = r.data || []; } catch (x) { RP.on = false; RP.list = []; }
};
const rpWhen = r => {
  const h = String(r.hour ?? 7).padStart(2, '0') + ':00', f = (RP_FREQ().find(x => x[0] === r.freq) || RP_FREQ()[0])[1];
  return r.freq === 'week' ? `${f} · ${RP_WD()[r.weekday ?? 0]} ${h}` : r.freq === 'month' ? `${f} · ${r.month_day || 1}. ${L('dnia', 'числа', 'day')} ${h}` : `${f} · ${h}`;
};
const rpWhat = r => { const t = r.kinds || []; return (t.length === RP_TYPES().length ? [L('cały dziennik', 'весь журнал', 'the whole journal')] : RP_TYPES().filter(x => t.includes(x[0])).map(x => x[1].toLowerCase())).concat(r.include_dev ? [rpDev().toLowerCase()] : [], r.include_inventory ? [rpInventory().toLowerCase()] : []).join(', '); };
const rpInventory = () => L('Spis zwierząt działu', 'Список животных отдела', 'Department animal inventory');
function reportsScreen() {
  if (!isAdmin() || !RP.on) return moreScreen();
  const row = r => `<button class="mrow rprow${r.active ? '' : ' off'}" data-rpedit="${esc(r.id)}"><span class="mic2">${ic('clipboard', 20)}</span><span class="mt"><b>${esc(r.email)}</b>
    <small>${esc(rpWhen(r))} · ${esc((r.departments || []).map(departmentName).join(', '))}</small><small>${esc(rpWhat(r))}</small>
    <small class="${r.last_error ? 'rperr' : ''}">${!r.active ? L('wyłączony', 'выключен', 'off') : r.last_error ? L('błąd: ', 'ошибка: ', 'error: ') + esc(r.last_error) : r.last_sent ? L('ostatnio wysłany ', 'последний отправлен ', 'last sent ') + fDate(new Date(r.last_sent).getTime()) + ' ' + fTime(new Date(r.last_sent).getTime()) + (r.last_count != null ? ' · ' + r.last_count + ' ' + L('wpisów', 'записей', 'records') : '') : L('jeszcze nie wysłany', 'ещё не отправлялся', 'not sent yet')}</small></span><span class="chev">${ic('chev', 16, 2.4)}</span></button>`;
  return `${head(L('Raporty e-mail', 'Отчёты на почту', 'E-mail reports'))}<div class="scroll">
  <p class="tip" style="margin:0 2px 10px">${L('Raport z dziennika przychodzi sam na wskazany adres. Ustawia go administrator.', 'Отчёт по журналу сам приходит на указанную почту. Настраивает администратор.', 'A journal report arrives by itself at the given address. Set up by the administrator.')}</p>
  ${RP.list.length ? `<div class="mgrp">${RP.list.map(row).join('')}</div>` : `<p class="empty">${L('Brak raportów', 'Отчётов пока нет', 'No reports yet')}</p>`}
  <button class="bl-btn wide" data-rpnew="1" style="margin-top:10px;background:var(--fab);color:var(--on-fab)">${ic('plus', 17, 2.6)}${L('Nowy raport', 'Новый отчёт', 'New report')}</button></div>`;
}
function rpSheet() {
  const f = st.rform; if (!f) return ''; const v = f.v;
  const chip = (attr, val, on, t) => `<button class="bl-chip phrase" data-${attr}="${esc(val)}" aria-pressed="${!!on}">${t}</button>`;
  const all = RP_TYPES().every(x => v.kinds.includes(x[0]));
  return `<div class="scrim" data-rpclose="1"></div><div class="bl-sheet full rpsh"><div class="grip"></div><div class="head"><h3>${ic('clipboard', 20)}${f.id ? L('Raport e-mail', 'Отчёт на почту', 'E-mail report') : L('Nowy raport', 'Новый отчёт', 'New report')}</h3><button class="bl-x" data-rpclose="1">${ic('x', 18)}</button></div>
  <label class="bl-field"><span>${L('Adres e-mail', 'Адрес почты', 'E-mail address')}</span><input class="inp" type="email" id="rpemail" value="${esc(v.email)}" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="name@example.com"></label>
  ${fld(L('Dział', 'Отдел', 'Department'), `<div class="bl-chips">${JOURNAL_DEPARTMENTS.map(d => chip('rpdep', d, v.departments.includes(d), esc(departmentName(d)))).join('')}</div>`)}
  ${fld(L('Co ma być w raporcie', 'Что включать в отчёт', 'What to include'), `<div class="rpgrp">${L('Wpisy z dziennika', 'Записи журнала', 'Journal entries')}</div>
    <div class="bl-chips">${chip('rpall', 1, all, L('Wszystko', 'Всё', 'Everything'))}${RP_TYPES().map(([k, t]) => chip('rpkind', k, v.kinds.includes(k), esc(t))).join('')}</div>
    <div class="rpgrp">${L('Dodatkowo', 'Дополнительно', 'Extras')}</div>
    <div class="bl-chips">${chip('rpdev', 1, v.include_dev, esc(rpDev()))}${chip('rpinventory', 1, v.include_inventory, esc(rpInventory()))}</div>
    ${v.include_dev || v.include_inventory ? `<p class="rphint">${[v.include_dev ? rpDev() + ' — ' + L('osobna część raportu, w języku raportu', 'отдельный раздел отчёта, на языке отчёта', 'a separate part of the report, in its language') : '', v.include_inventory ? rpInventory() + ' — ' + L('tabela w wiadomości i plik Excel w załączniku', 'таблица в письме и файл Excel во вложении', 'a table in the e-mail and an Excel attachment') : ''].filter(Boolean).map(esc).join('<br>')}</p>` : ''}`)}
  ${fld(L('Jak często', 'Как часто', 'How often'), `<div class="bl-seg three">${RP_FREQ().map(([k, t]) => `<button data-rpfreq="${k}" aria-pressed="${v.freq === k}">${t}</button>`).join('')}</div>`)}
  ${v.freq === 'week' ? fld(L('Dzień tygodnia', 'День недели', 'Day of the week'), `<div class="bl-chips">${RP_WD().map((t, i) => chip('rpwd', i, v.weekday === i, t)).join('')}</div>`) : ''}
  ${v.freq === 'month' ? fld(L('Dzień miesiąca', 'Число месяца', 'Day of the month'), `<div class="numrow"><input class="inp" id="rpmd" inputmode="numeric" value="${esc(v.month_day)}" placeholder="1"><em>1–28</em></div>`) : ''}
  ${fld(L('Godzina wysyłki', 'Время отправки', 'Sending time'), `<select class="inp" id="rphour">${Array.from({length: 24}, (_, h) => `<option value="${h}" ${v.hour === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select>`)}
  ${fld(L('Język raportu', 'Язык отчёта', 'Report language'), `<div class="bl-seg three">${[['pl', 'Polski'], ['ru', 'Русский'], ['en', 'English']].map(([k, t]) => `<button data-rplang="${k}" aria-pressed="${v.lang === k}">${t}</button>`).join('')}</div>`)}
  <button class="tgl2 ${v.active ? 'on' : ''}" data-rpactive="1"><span class="box">${v.active ? ic('check', 14, 3) : ''}</span><span><b>${L('Raport włączony', 'Отчёт включён', 'Report on')}</b><small>${L('wyłącz, żeby wstrzymać wysyłkę', 'выключи, чтобы приостановить отправку', 'turn off to pause sending')}</small></span></button>
  <p class="tip">${L('Raport obejmuje wpisy między kolejnymi terminami wysyłki (czas warszawski). Raport próbny obejmuje wpisy od ostatniego terminu do teraz.', 'Рапорт включает записи между двумя плановыми отправками по варшавскому времени. Пробный - с последней плановой отсечки до текущего момента.', 'Reports cover the interval between scheduled sends in Warsaw time. A test covers the time from the last scheduled cutoff until now.')}</p>
  <p class="err" role="alert">${esc(f.err || '')}</p>
  <div class="rpfoot">${f.id ? `<div class="bl-row" style="gap:8px"><button class="bl-btn" style="flex:1" data-rptest="1" ${f.busy ? 'disabled' : ''}>${ic('share', 17)}${L('Wyślij próbny', 'Отправить пробный', 'Send a test')}</button><button class="bl-btn danger" style="flex:1" data-rpdel="1" ${f.busy ? 'disabled' : ''}>${ic('x', 17)}${L('Usuń', 'Удалить', 'Delete')}</button></div>` : ''}
  <button class="bl-btn solid save wide" style="background:var(--fab);color:var(--on-fab);margin-top:8px" data-rpsave="1" ${f.busy ? 'disabled' : ''}>${L('Zapisz', 'Сохранить', 'Save')}</button></div></div>`;
}
// «Zmiany w aplikacji» (owner 20.12.2026): the development notes of the period as their own part of the e-mail (report_subs.include_dev)
const rpDev = () => L('Zmiany w aplikacji', 'Изменения в приложении', 'App changes');
const rpOpen = r => { st.rform = {id: r ? r.id : null, err: '', busy: 0, v: r ? {include_dev: !!r.include_dev, include_inventory: !!r.include_inventory, email: r.email, departments: (r.departments || []).slice(), kinds: (r.kinds || []).slice(), freq: r.freq || 'day', weekday: r.weekday ?? 0, month_day: r.month_day || 1, hour: r.hour ?? 7, lang: r.lang || 'pl', active: r.active !== false}
  : {include_dev: true, include_inventory: false, email: '', departments: visibleDepartments().slice(0, 1), kinds: RP_TYPES().map(x => x[0]), freq: 'day', weekday: 0, month_day: 1, hour: 7, lang: lang, active: true}};
  history.pushState({v2: 1, nav: navOf()}, ''); render(); };
const rpRead = () => { const f = st.rform, v = f.v, e = $('#rpemail'), m = $('#rpmd'), h = $('#rphour'); if (e) v.email = e.value.trim(); if (m) v.month_day = m.value.trim(); if (h) v.hour = +h.value; };
async function rpSave() {
  rpRead(); const f = st.rform, v = f.v, err = m => { f.err = m; render(); };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return err(L('Podaj poprawny adres e-mail', 'Укажи правильный адрес почты', 'Enter a valid e-mail address'));
  if (!v.departments.length) return err(L('Wybierz dział', 'Выбери отдел', 'Choose the department'));
  if (!v.kinds.length && !v.include_dev && !v.include_inventory) return err(L('Wybierz, co ma być w raporcie', 'Выбери, что включать в отчёт', 'Choose what to include'));
  const md = +v.month_day; if (v.freq === 'month' && !(Number.isInteger(md) && md >= 1 && md <= 28)) return err(L('Dzień miesiąca: 1–28', 'Число месяца: 1–28', 'Day of the month: 1–28'));
  const row = {include_dev: !!v.include_dev, include_inventory: v.include_inventory, email: v.email.toLowerCase(), departments: v.departments, kinds: RP_TYPES().map(x => x[0]).filter(k => v.kinds.includes(k)), freq: v.freq,
    weekday: v.freq === 'week' ? v.weekday : null, month_day: v.freq === 'month' ? md : null, hour: v.hour, lang: v.lang, active: v.active};
  f.busy = 1; f.err = ''; render();
  try {
    const r = f.id ? await sb.from('report_subs').update(row).eq('id', f.id).select() : await sb.from('report_subs').insert(row).select();
    if (r.error) throw r.error; await LOAD.report_subs(); st.rform = null; toast(L('Raport zapisany', 'Отчёт сохранён', 'Report saved'));
  } catch (x) { f.busy = 0; f.err = errText(x); }
  render();
}
async function rpDelete() {
  const f = st.rform; if (!f || !f.id) return;
  if (!(await askConfirm(L('Usunąć raport?', 'Удалить отчёт?', 'Delete the report?'), L('Na ten adres nie będą już przychodzić raporty.', 'На этот адрес больше не будут приходить отчёты.', 'No more reports will be sent to this address.'), L('Usuń', 'Удалить', 'Delete'), true))) return;
  try { const r = await sb.from('report_subs').delete().eq('id', f.id); if (r.error) throw r.error; await LOAD.report_subs(); st.rform = null; toast(L('Usunięto', 'Удалено', 'Deleted')); }
  catch (x) { f.err = errText(x); }
  render();
}
async function rpTest() {
  const f = st.rform; if (!f || !f.id) return;
  rpRead();
  const saved = RP.list.find(r => r.id === f.id);
  if (!saved || !!saved.include_inventory !== f.v.include_inventory || !!saved.include_dev !== !!f.v.include_dev || saved.email !== f.v.email ||
      saved.hour !== f.v.hour || saved.freq !== f.v.freq || saved.lang !== f.v.lang ||
      (saved.freq === 'week' && saved.weekday !== f.v.weekday) ||
      (saved.freq === 'month' && saved.month_day !== +f.v.month_day) ||
      String(saved.kinds) !== String(f.v.kinds) || String(saved.departments) !== String(f.v.departments)) {
    f.err = L('Najpierw zapisz zmiany.', 'Сначала сохрани изменения.', 'Save changes first.');
    return render();
  }
  f.busy = 1; f.err = ''; render();
  try {
    const {data, error} = await sb.functions.invoke('report', {body: {action: 'test', id: f.id}});
    let code = data && data.error; if (error) { try { code = (await error.context.json()).error; } catch (x) { code = 'server'; } }
    if (code) f.err = code === 'not_configured' ? L('Poczta nie jest jeszcze skonfigurowana na serwerze.', 'Почта на сервере ещё не настроена.', 'The mail is not set up on the server yet.') : code === 'send_failed' ? L('Nie udało się wysłać raportu. Sprawdź adres i ustawienia SMTP.', 'Не удалось отправить отчёт. Проверь адрес и настройки SMTP.', 'Could not send the report. Check the address and SMTP settings.') : L('Nie udało się wysłać: ', 'Не удалось отправить: ', 'Could not send: ') + code;
    else toast(L('Wysłano raport próbny na ', 'Пробный отчёт отправлен на ', 'Test report sent to ') + f.v.email + (data && data.count != null ? ' · ' + data.count + ' ' + L('wpisów', 'записей', 'records') : ''));
  } catch (x) { f.err = errText(x); }
  f.busy = 0; render();
}
const _nowRp = nowScreen;
nowScreen = function () { return st.scr === 'reports' ? reportsScreen() : _nowRp(); };
const _moreRp = moreScreen;
moreScreen = function () {
  const h = _moreRp(); if (!isAdmin() || !RP.on) return h;
  const i = h.indexOf('data-scr="exp"'), e = i < 0 ? -1 : h.indexOf('</button>', i) + 9; if (e < 9) return h;
  const n = RP.list.filter(r => r.active).length;
  return h.slice(0, e) + `<button class="mrow" data-scr="reports"><span class="mic2">${ic('clipboard', 20)}</span><span class="mt"><b>${L('Raporty e-mail', 'Отчёты на почту', 'E-mail reports')}</b><small>${L('dziennik na pocztę: codziennie, co tydzień, co miesiąc', 'журнал на почту: каждый день, неделю, месяц', 'the journal by e-mail: daily, weekly, monthly')}</small></span>${n ? `<em>${n}</em>` : ''}<span class="chev">${ic('chev', 16, 2.4)}</span></button>` + h.slice(e);
};
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-rpedit],[data-rpnew],[data-rpclose],[data-rpdep],[data-rpkind],[data-rpall],[data-rpfreq],[data-rpwd],[data-rplang],[data-rpinventory],[data-rpdev],[data-rpactive],[data-rpsave],[data-rpdel],[data-rptest]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation(); const d = b.dataset, f = st.rform;
  if (d.rpnew) return rpOpen(null);
  if (d.rpedit) return rpOpen(RP.list.find(r => r.id === d.rpedit));
  if (!f) return;
  if (d.rpclose) { st.rform = null; return render(); }
  if (d.rpsave) return rpSave();
  if (d.rpdel) return rpDelete();
  if (d.rptest) return rpTest();
  rpRead(); const v = f.v, tog = (a, x) => a.includes(x) ? a.filter(y => y !== x) : a.concat(x);
  if (d.rpdep) v.departments = tog(v.departments, d.rpdep);
  if (d.rpkind) v.kinds = tog(v.kinds, d.rpkind);
  if (d.rpall) v.kinds = RP_TYPES().every(x => v.kinds.includes(x[0])) ? [] : RP_TYPES().map(x => x[0]);
  if (d.rpfreq) v.freq = d.rpfreq;
  if (d.rpwd != null) v.weekday = +d.rpwd;
  if (d.rplang) v.lang = d.rplang;
  if (d.rpinventory) v.include_inventory = !v.include_inventory;
  if (d.rpdev) v.include_dev = !v.include_dev;
  if (d.rpactive) v.active = !v.active;
  render();
}, true);
// the phone «back» closes the sheet first
addEventListener('popstate', e => { if (!st.rform) return; e.stopImmediatePropagation(); st.rform = null; history.pushState({v2: 1, nav: navOf()}, ''); render(); }, true);
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () {
    _r(); const app = document.querySelector('#app > .app'); if (st.rform && app && st.gate === 'app') app.insertAdjacentHTML('beforeend', rpSheet());
    if (st.scr === 'reports') document.querySelectorAll('.bl-nav [data-scr=more], .pc-rail [data-scr=more]').forEach(b => b.setAttribute('aria-current', 'page'));
  };
  const _g = go; go = function (o) { if (o && o.scr) st.rform = null; return _g(o); };
});
document.head.insertAdjacentHTML('beforeend', '<style>.rprow .mt small{display:block}.rprow.off{opacity:.6}.rpgrp{font:600 12.5px/1.3 var(--font-text);color:var(--muted);margin:4px 2px 6px}.rpgrp~.rpgrp{margin-top:12px}.rphint{margin:8px 2px 0;font:500 12.5px/1.35 var(--font-text);color:var(--muted)}.rperr{color:var(--health)!important}.rpsh .bl-field{margin-bottom:12px}.rpsh select.inp{width:100%}.rpsh{max-height:calc(100dvh - 16px);overflow-y:auto;overscroll-behavior:contain;padding-bottom:calc(12px + env(safe-area-inset-bottom))}.rpsh .rpfoot{position:sticky;bottom:0;z-index:2;background:var(--card);margin:0 -14px;padding:8px 14px 0;box-shadow:0 -10px 14px -6px var(--card)}</style>');
