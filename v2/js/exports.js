// exports.js — v2: «More» → «Print and export» (a screen of its own, scr 'exp'; like «QR codes to print»).
// PDF: journal report (period window of report.js), collection, a species card (chosen from a list).
// Tables: journal (period: day, week, this month, this year, everything or own dates), collection, species, enclosures — a preview of the rows, then
//   «Download (Excel)» — CSV file (separator «;», UTF-8, opens in Excel / Google Sheets);
//   «Copy» — the table as tab-separated text: pasted into a Google sheet or Excel it fills the cells;
//   «Table as PDF» — the table in the PDF preview of report.js (print / save as PDF);
//   «Google sheet» — the link of the user's sheet is kept on the device; «Open the sheet» opens it to paste the copied table.
//   Writing straight into the sheet needs a one-time Google sign-in set up for the site (Google Cloud project) — not done yet,
//   so the button says so instead of pretending.
// All date / time fields of the app (here and elsewhere): a tap anywhere on the field opens the browser's calendar / clock
// (showPicker), not only the small icon.
// Loads after feeding.js (uses pkPath of select.js, repOpen / collectionDoc / spDoc of report.js).

const EXP = (() => { try { return Object.assign({set: 'log', per: 'm0', gs: ''}, JSON.parse(store.get('v2exp') || '{}')); } catch (x) { return {set: 'log', per: 'm0', gs: ''}; } })();
if (typeof EXP.per !== 'string' || EXP.per === 'm3' || EXP.per === 'd3') EXP.per = 'm0';
const expSave = () => store.set('v2exp', JSON.stringify(EXP));
const EXP_SETS = () => [['log', L('Dziennik', 'Журнал', 'Journal')], ['an', L('Kolekcja', 'Коллекция', 'Collection')], ['sp', L('Gatunki', 'Виды', 'Species')], ['pl', L('Woliery', 'Вольеры', 'Enclosures')]];
// quick periods: today, week (counting today), this month, this year, everything, or own dates (EXP.from / EXP.to)
const EXP_PER = () => [['d1', L('Dzień', 'День', 'Day')], ['d7', L('Tydzień', 'Неделя', 'Week')], ['m0', L('Ten miesiąc', 'Этот месяц', 'This month')], ['y0', L('Ten rok', 'Этот год', 'This year')], ['all', L('Wszystko', 'Всё', 'Everything')], ['own', L('Okres…', 'Период…', 'Period…')]];
function expRange() {
  const d = new Date(), t0 = today0(), end = Date.now() + DAY, p = EXP.per;
  if (p === 'd1' || p === 'd7') return [t0 - (+p.slice(1) - 1) * DAY, end];
  if (p === 'y0') return [new Date(d.getFullYear(), 0, 1).getTime(), end];
  if (p === 'all') return [0, end];
  if (p === 'own') { const a = EXP.from ? new Date(EXP.from + 'T00:00').getTime() : 0, b = EXP.to ? new Date(EXP.to + 'T00:00').getTime() + DAY : end; return [a, b]; }
  return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), end];
}
const expPerLabel = () => EXP.per === 'own' ? `${EXP.from ? fDateY(new Date(EXP.from + 'T12:00').getTime()) : '…'} — ${EXP.to ? fDateY(new Date(EXP.to + 'T12:00').getTime()) : '…'}` : EXP_PER().find(x => x[0] === EXP.per)[1];
const expSex = a => a.grp ? L('grupa', 'группа', 'group') : a.sex === 'm' ? L('samiec', 'самец', 'male') : a.sex === 'f' ? L('samica', 'самка', 'female') : '';
// rows of the chosen set: [header, ...rows]
function expRows() {
  const dep = visibleDepartments().length > 1, dcol = dep ? [departmentLabel()] : [], dval = x => dep ? [x.department ? departmentName(x.department) : ''] : [];
  if (EXP.set === 'an') return [[L('Nazwa', 'Имя', 'Name'), L('Gatunek', 'Вид', 'Species'), L('Łacina', 'Латынь', 'Latin'), L('Płeć', 'Пол', 'Sex'), L('Obrączka', 'Кольцо', 'Ring'), L('Chip', 'Чип', 'Chip'), L('Miejsce', 'Место', 'Place'), L('Urodzony', 'Родился', 'Born'), L('Przybył', 'Прибыл', 'Arrived'), L('Pochodzenie', 'Происхождение', 'Origin'), ...dcol],
    ...anActive().slice().sort((a, b) => anTitle(a).localeCompare(anTitle(b), LOC(), {numeric: true})).map(a => { const s = spBy(a.species_id); return [a.name, anTitle(a), (s && s.latin) || '', expSex(a), a.ring || '', a.chip || '', plName(plByName(anEncl(a))) || anEncl(a) || '', a.born ? String(a.born).slice(0, 10) : '', a.arrived ? String(a.arrived).slice(0, 10) : '', a.origin || '', ...dval(a)]; })];
  if (EXP.set === 'sp') return [['Polski', 'Русский', 'English', L('Łacina', 'Латынь', 'Latin'), L('W kolekcji', 'В коллекции', 'In the collection')],
    ...[...D.sp.values()].sort((a, b) => spName(a).localeCompare(spName(b), LOC())).map(s => [s.name_pl || '', s.name_ru || '', s.name_en || '', s.latin || '', String(anActive().filter(a => a.species_id === s.id).length)])];
  if (EXP.set === 'pl') return [[L('Nazwa', 'Название', 'Name'), L('Należy do', 'Входит в', 'Part of'), L('Zwierząt', 'Животных', 'Animals'), ...dcol],
    ...D.pl.filter(p => p.active !== false).sort((a, b) => plName(a).localeCompare(plName(b), LOC(), {numeric: true})).map(p => [plName(p), typeof pkPath === 'function' ? pkPath(p) : '', String(anOfPlace(p).length), ...dval(p)])];
  const [from, to] = expRange();
  return [[L('Data', 'Дата', 'Date'), L('Godzina', 'Время', 'Time'), L('Grupa', 'Группа', 'Group'), L('Wpis', 'Запись', 'Record'), L('Kto / co', 'Кто / что', 'Who / what'), L('Opis', 'Описание', 'Description'), L('Autor', 'Автор', 'Author'), ...dcol],
    ...D.rec.filter(x => x.at >= from && x.at < to).sort((a, b) => a.at - b.at).map(r => [ymd(r.at), r.f.nt ? '' : fTime(r.at), GROUPS.find(g => g.id === kGroup(r.k)).n(), recTitle(r), recWho(r), r.note || '', nameOf(r.by), ...dval(r)])];
}
const expName = () => ({log: L('dziennik', 'журнал', 'journal'), an: L('kolekcja', 'коллекция', 'collection'), sp: L('gatunki', 'виды', 'species'), pl: L('woliery', 'вольеры', 'enclosures')})[EXP.set] + '-' + ymd(Date.now());
function expCsv(rows) {
  const q = v => { const s = String(v ?? ''); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const blob = new Blob(['﻿' + rows.map(r => r.map(q).join(';')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = expName() + '.csv'; document.body.appendChild(a); a.click(); a.remove();
}
const expTsv = rows => rows.map(r => r.map(v => String(v ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
const expTable = (rows, max) => `<table class="exptab"><thead><tr>${rows[0].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1, max ? max + 1 : undefined).map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const expGsOk = u => /^https:\/\/docs\.google\.com\/spreadsheets\/d\/[\w-]{20,}/.test(String(u || ''));

function expScreen() {
  const rows = expRows(), n = rows.length - 1, row = (attr, icon, t, s) => `<button class="mrow" ${attr}><span class="mic2">${ic(icon, 20)}</span><span class="mt"><b>${t}</b><small>${s}</small></span><span class="chev">${ic('chev', 16, 2.4)}</span></button>`;
  const sps = [...D.sp.values()].sort((a, b) => spName(a).localeCompare(spName(b), LOC()));
  return `${head(L('Druk i eksport', 'Печать и экспорт', 'Print and export'))}<div class="scroll">
  <div class="sec"><span>PDF</span></div>
  <div class="mgrp">${row('data-repf="1"', 'pdf', L('Raport z dziennika', 'Отчёт по журналу', 'Journal report'), L('okres, grupy, zdjęcia', 'период, группы, фото', 'period, groups, photos'))}
  ${row('data-repcollection="1"', 'pdf', collectionTitle(), L('wszystkie zwierzęta według wolier', 'все животные по вольерам', 'all animals by enclosure'))}
  <div class="mrow exsprow"><span class="mic2">${ic('pdf', 20)}</span><span class="mt"><b>${L('Karta gatunku', 'Карточка вида', 'Species card')}</b><select class="inp" id="exsp">${sps.map(s => `<option value="${s.id}" ${s.id === EXP.sp ? 'selected' : ''}>${esc(spName(s))}</option>`).join('')}</select></span><button class="bl-btn" data-exsp="1">PDF</button></div></div>
  <div class="sec"><span>${L('Tabele', 'Таблицы', 'Tables')}</span></div>
  <div class="mgrp exbox">
  <div class="seg2 exset">${EXP_SETS().map(([k, t]) => `<button data-exset="${k}" aria-pressed="${EXP.set === k}">${t}</button>`).join('')}</div>
  ${EXP.set === 'log' ? `<div class="bl-chips">${EXP_PER().map(([k, t]) => `<button class="bl-chip phrase" data-exper="${k}" aria-pressed="${EXP.per === k}">${t}</button>`).join('')}</div>`
    + (EXP.per === 'own' ? `<div class="frow exown"><label class="bl-field"><span>${L('Od', 'С', 'From')}</span><input class="inp" type="date" data-exd="from" value="${esc(EXP.from || '')}" max="${ymd(Date.now())}"></label><label class="bl-field"><span>${L('Do', 'По', 'To')}</span><input class="inp" type="date" data-exd="to" value="${esc(EXP.to || '')}" max="${ymd(Date.now())}"></label></div>${EXP.from && EXP.to && EXP.from > EXP.to ? `<p class="err">${L('Data początku jest późniejsza niż końca', 'Дата начала позже даты окончания', 'The start date is after the end date')}</p>` : ''}` : '') : ''}
  <p class="excnt">${L('Wierszy', 'Строк', 'Rows')}: <b>${n}</b>${n > 30 ? ` · ${L('podgląd pierwszych 30', 'показаны первые 30', 'first 30 shown')}` : ''}</p>
  <div class="exwrap">${n ? expTable(rows, 30) : `<p class="empty">${L('Brak danych', 'Нет данных', 'No data')}</p>`}</div>
  <div class="exbtns"><button class="bl-btn solid" data-excsv="1" ${n ? '' : 'disabled'}>${ic('list', 17)}${L('Pobierz (Excel)', 'Скачать (Excel)', 'Download (Excel)')}</button><button class="bl-btn" data-excopy="1" ${n ? '' : 'disabled'}>${ic('copy', 17)}${L('Kopiuj', 'Копировать', 'Copy')}</button><button class="bl-btn" data-expdf="1" ${n ? '' : 'disabled'}>${ic('pdf', 17)}PDF</button></div></div>
  <div class="sec"><span>${L('Arkusz Google', 'Google-таблица', 'Google sheet')}</span></div>
  <div class="mgrp exbox"><label class="bl-field"><span>${L('Link do arkusza', 'Ссылка на таблицу', 'Sheet link')}</span><input class="inp" id="exgs" value="${esc(EXP.gs)}" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off" spellcheck="false"></label>
  ${EXP.gs && !expGsOk(EXP.gs) ? `<p class="err">${L('To nie jest link do arkusza Google', 'Это не ссылка на Google-таблицу', 'This is not a Google sheet link')}</p>` : ''}
  <p class="tip">${L('Teraz: „Kopiuj” → „Otwórz arkusz” → wklej w komórkę A1. Bezpośredni zapis do arkusza wymaga jednorazowej konfiguracji logowania Google dla strony.', 'Сейчас: «Копировать» → «Открыть таблицу» → вставить в ячейку A1. Прямая запись в таблицу требует один раз настроить вход Google для сайта.', 'Now: “Copy” → “Open the sheet” → paste into cell A1. Writing straight into the sheet needs a one-time Google sign-in setup for the site.')}</p>
  <div class="exbtns"><button class="bl-btn" data-exgsopen="1" ${expGsOk(EXP.gs) ? '' : 'disabled'}>${ic('link', 17)}${L('Otwórz arkusz', 'Открыть таблицу', 'Open the sheet')}</button><button class="bl-btn" data-exgssend="1" disabled>${L('Wyślij do arkusza — wymaga konfiguracji', 'Отправить в таблицу — нужна настройка', 'Send to the sheet — needs setup')}</button></div></div></div>`;
}
const _nowExp = nowScreen;
nowScreen = function () { return st.scr === 'exp' ? expScreen() : _nowExp(); };
// «More»: the CSV row becomes «Print and export»
const _moreExp = moreScreen;
moreScreen = function () {
  const h = _moreExp(), i = h.indexOf('data-msheet="csv"'); if (i < 0) return h;
  const a = h.lastIndexOf('<button', i), b = h.indexOf('</button>', i) + 9;
  return h.slice(0, a) + `<button class="mrow" data-scr="exp"><span class="mic2">${ic('pdf', 20)}</span><span class="mt"><b>${L('Druk i eksport', 'Печать и экспорт', 'Print and export')}</b><small>${L('PDF, tabele, Excel, arkusz Google', 'PDF, таблицы, Excel, Google-таблица', 'PDF, tables, Excel, Google sheet')}</small></span><span class="chev">${ic('chev', 16, 2.4)}</span></button>` + h.slice(b);
};
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); if (st.scr === 'exp') document.querySelectorAll('.bl-nav [data-scr=more], .pc-rail [data-scr=more]').forEach(b => b.setAttribute('aria-current', 'page')); }; });
document.addEventListener('click', e => {
  if (st.scr !== 'exp') return;
  const t = e.target, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  const s = t.closest('[data-exset]'); if (s) { stop(); EXP.set = s.dataset.exset; expSave(); return render(); }
  const p = t.closest('[data-exper]'); if (p) { stop(); EXP.per = p.dataset.exper; if (EXP.per === 'own' && !EXP.from) { EXP.from = ymd(today0() - 6 * DAY); EXP.to = ymd(Date.now()); } expSave(); return render(); }
  if (t.closest('[data-excsv]')) { stop(); return expCsv(expRows()); }
  if (t.closest('[data-excopy]')) { stop(); const txt = expTsv(expRows());
    return (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast(L('Tabela skopiowana — wklej w arkuszu', 'Таблица скопирована — вставь в таблицу', 'Table copied — paste it into the sheet')), () => toast(L('Nie udało się skopiować', 'Не удалось скопировать', 'Could not copy'))); }
  if (t.closest('[data-expdf]')) { stop(); const rows = expRows(), title = EXP_SETS().find(x => x[0] === EXP.set)[1] + (EXP.set === 'log' ? ' · ' + expPerLabel() : '');
    st.rep = {title: title + ' — ' + fDateY(Date.now()), html: `<div class="rphead"><div><p class="rpkind">${L('Tabela', 'Таблица', 'Table')}</p><h1>${esc(title)}</h1><p class="rpmuted">${rows.length - 1} ${L('wierszy', 'строк', 'rows')}</p></div></div>${expTable(rows)}${repFoot()}`}; return render(); }
  if (t.closest('[data-exsp]')) { stop(); const sel = document.getElementById('exsp'), sp = sel && spBy(sel.value); if (sp) { EXP.sp = sp.id; expSave(); repOpen(spDoc, sp); } return; }
  if (t.closest('[data-exgsopen]')) { stop(); if (expGsOk(EXP.gs)) window.open(EXP.gs, '_blank', 'noopener'); }
}, true);
document.addEventListener('change', e => { const dt = e.target.closest && e.target.closest('[data-exd]'); if (dt && st.scr === 'exp') { EXP[dt.dataset.exd] = dt.value; expSave(); setTimeout(render, 0); return; } if (e.target.id === 'exgs' && st.scr === 'exp') { EXP.gs = e.target.value.trim(); expSave(); setTimeout(render, 0); } });
if (!BirdLog.icons.copy) BirdLog.icons.copy = '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>';
if (!BirdLog.icons.link) BirdLog.icons.link = '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>';
document.head.insertAdjacentHTML('beforeend', '<style>.exbox{display:flex;flex-direction:column;gap:10px;padding:12px}.exset{display:flex}.exset button{flex:1;font-size:13px;padding:0 4px}.excnt{margin:0;font:600 13px/1.3 var(--font-text);color:var(--muted)}.excnt b{color:var(--ink)}'
  + '.exwrap{overflow:auto;max-height:320px;border:1px solid var(--line);border-radius:12px;background:var(--card)}.exptab,.repdoc .exptab{border-collapse:collapse;font:500 12.5px/1.3 var(--font-text);min-width:100%}.exptab th,.exptab td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top;white-space:nowrap;max-width:260px;overflow:hidden;text-overflow:ellipsis}.exptab th{position:sticky;top:0;background:var(--soft);font-weight:700;color:var(--ink)}'
  + '.repdoc .exptab th,.repdoc .exptab td{white-space:normal;border:1px solid #ccc;color:#000;background:#fff;font-size:10.5px}.repdoc .exptab th{background:#eee}'
  + '.exbtns{display:flex;flex-wrap:wrap;gap:8px}.exbtns .bl-btn{flex:1 1 auto;display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;font-size:14px}.exbtns .bl-btn.solid{background:var(--fab);color:var(--on-fab)}.exbtns .bl-btn[disabled]{opacity:.55}'
  + '.exown{margin:0}@media (min-width: 700px) and (min-height: 500px){.exbox>.bl-chips{gap:5px}.exbox>.bl-chips .bl-chip{flex:none;min-height:34px;padding:0 10px;font-size:12.5px}}.exsprow{cursor:default}.exsprow .mt{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1}.exsprow select{min-height:40px;font-size:14px}.exsprow .bl-btn{flex:none;min-height:40px;padding:0 16px}</style>');

/* date / time fields: a tap on the field opens the calendar */
document.addEventListener('click', e => {
  const i = e.target.closest && e.target.closest('input[type=date],input[type=time],input[type=datetime-local]');
  if (!i || i.disabled || i.readOnly || typeof i.showPicker !== 'function') return;
  try { i.showPicker(); } catch (x) {}
});
