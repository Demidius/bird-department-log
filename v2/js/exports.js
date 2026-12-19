// exports.js — v2: «More» → «Print and export» (a screen of its own, scr 'exp'; like «QR codes to print»).
// PDF: journal report (period window of report.js), collection, a species card (chosen from a list).
// Tables: journal (period: day, week, this month, this year, everything or own dates), collection, species, enclosures — a preview of the rows, then
//   «Download Excel» — an .xlsx file (opens in Excel, Google Sheets, LibreOffice);
//   «Copy» — the table as tab-separated text: pasted into a Google sheet or Excel it fills the cells;
//   «Table as PDF» — the table in the PDF preview of report.js (print / save as PDF);
// All date / time fields of the app (here and elsewhere): a tap anywhere on the field opens the browser's calendar / clock
// (showPicker), not only the small icon.
// Loads after feeding.js (uses pkPath of select.js, repOpen / collectionDoc / spDoc of report.js).

const EXP = (() => { try { return Object.assign({set: 'log', per: 'm0'}, JSON.parse(store.get('v2exp') || '{}')); } catch (x) { return {set: 'log', per: 'm0'}; } })();
delete EXP.gs;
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
  if (EXP.set === 'an') return [[L('Nazwa', 'Имя', 'Name'), L('Gatunek', 'Вид', 'Species'), L('Łacina', 'Латынь', 'Latin'), L('Płeć', 'Пол', 'Sex'), L('Obrączka', 'Кольцо', 'Ring'), L('Chip', 'Чип', 'Chip'), L('Miejsce', 'Место', 'Place'), L('Urodzony', 'Родился', 'Born'), L('Przybył', 'Прибыл', 'Arrived'), L('Pochodzenie', 'Происхождение', 'Origin'), L('Nr ZIMS', 'Nr ZIMS', 'ZIMS No.'), L('Nr KW', 'Nr KW', 'KW No.'), L('Stan zwierzęcia', 'Состояние животного', 'Animal condition'), ...dcol],
    ...anActive().slice().sort((a, b) => anTitle(a).localeCompare(anTitle(b), LOC(), {numeric: true})).map(a => { const s = spBy(a.species_id); return [a.name, anTitle(a), (s && s.latin) || '', expSex(a), a.ring || '', a.chip || '', plPathName(anEncl(a)), a.born ? String(a.born).slice(0, 10) : '', a.arrived ? String(a.arrived).slice(0, 10) : '', a.origin || '', a.zims || '', a.kw || '', a.state || '', ...dval(a)]; })];
  if (EXP.set === 'sp') return [['Polski', 'Русский', 'English', L('Łacina', 'Латынь', 'Latin'), L('W kolekcji', 'В коллекции', 'In the collection')],
    ...[...D.sp.values()].sort((a, b) => spName(a).localeCompare(spName(b), LOC())).map(s => [s.name_pl || '', s.name_ru || '', s.name_en || '', s.latin || '', String(anActive().filter(a => a.species_id === s.id).length)])];
  if (EXP.set === 'pl') return [[L('Nazwa', 'Название', 'Name'), L('Należy do', 'Входит в', 'Part of'), L('Zwierząt', 'Животных', 'Animals'), ...dcol],
    ...D.pl.filter(p => p.active !== false).sort((a, b) => plName(a).localeCompare(plName(b), LOC(), {numeric: true})).map(p => [plName(p), typeof pkPath === 'function' ? pkPath(p) : '', String(anOfPlace(p).length), ...dval(p)])];
  const [from, to] = expRange();
  return [[L('Data', 'Дата', 'Date'), L('Godzina', 'Время', 'Time'), L('Grupa', 'Группа', 'Group'), L('Wpis', 'Запись', 'Record'), L('Kto / co', 'Кто / что', 'Who / what'), L('Opis', 'Описание', 'Description'), L('Autor', 'Автор', 'Author'), ...dcol],
    ...D.rec.filter(x => x.at >= from && x.at < to).sort((a, b) => a.at - b.at).map(r => [ymd(r.at), r.f.nt ? '' : fTime(r.at), GROUPS.find(g => g.id === kGroup(r.k)).n(), recTitle(r), recWho(r), r.note || '', nameOf(r.by), ...dval(r)])];
}
const expName = () => ({log: L('dziennik', 'журнал', 'journal'), an: L('kolekcja', 'коллекция', 'collection'), sp: L('gatunki', 'виды', 'species'), pl: L('woliery', 'вольеры', 'enclosures')})[EXP.set] + '-' + ymd(Date.now());
// XLSX without libraries: a ZIP (stored, no compression) of the few XML parts Excel needs; one sheet, bold shaded header,
// first row frozen, column widths from the content; dates (yyyy-mm-dd) and times (hh:mm) become real dates / times,
// counts become numbers; everything else stays text (rings like «01» keep their zero).
const XL_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const xlCrc = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = XL_CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function xlZip(files) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text), crc = xlCrc(data);
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
    parts.push(new Uint8Array(head), nb, data);
    cen.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
    off += head.length + nb.length + data.length;
  }
  const cs = cen.reduce((n, x) => n + x.length, 0);
  return new Blob([...parts, ...cen, new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), ...u16(0)])], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
const xlEsc = v => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const xlCol = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
function xlCell(v, ref, numCol) {
  const t = String(v ?? '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) { const [y, m, d] = t.split('-').map(Number); return `<c r="${ref}" s="2"><v>${(Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000}</v></c>`; }
  if (/^\d{1,2}:\d{2}$/.test(t)) { const [h, mi] = t.split(':').map(Number); return `<c r="${ref}" s="3"><v>${(h * 60 + mi) / 1440}</v></c>`; }
  if (numCol && /^(0|[1-9]\d{0,14})$/.test(t)) return `<c r="${ref}"><v>${t}</v></c>`;
  return t === '' ? '' : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xlEsc(t)}</t></is></c>`;
}
function expXlsx(rows, sheet, numCols = []) {
  const w = rows[0].map((_, i) => Math.min(50, Math.max(8, ...rows.slice(0, 500).map(r => String(r[i] ?? '').length + 2))));
  const body = rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => ri ? xlCell(v, xlCol(ci) + (ri + 1), numCols.includes(ci)) : `<c r="${xlCol(ci)}1" s="1" t="inlineStr"><is><t xml:space="preserve">${xlEsc(v)}</t></is></c>`).join('')}</row>`).join('');
  const ws = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${w.map((x, i) => `<col min="${i + 1}" max="${i + 1}" width="${x}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><autoFilter ref="A1:${xlCol(rows[0].length - 1)}${rows.length}"/></worksheet>`;
  const st = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/><numFmt numFmtId="165" formatCode="hh:mm;@"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFE3ECE6"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  const name = xlEsc(String(sheet).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Sheet1');
  return xlZip([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${name}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${name.replace(/'/g, "''")}'!$A$1:$${xlCol(rows[0].length - 1)}$${rows.length}</definedName></definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', st], ['xl/worksheets/sheet1.xml', ws]]);
}
function expDownload(rows) {
  const blob = expXlsx(rows, EXP_SETS().find(x => x[0] === EXP.set)[1], ({sp: [4], pl: [2]})[EXP.set] || []);
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = expName() + '.xlsx'; document.body.appendChild(a); a.click(); a.remove();
}
const expTsv = rows => rows.map(r => r.map(v => String(v ?? '').replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
const expTable = (rows, max) => `<table class="exptab"><thead><tr>${rows[0].map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.slice(1, max ? max + 1 : undefined).map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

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
  <div class="exbtns"><button class="bl-btn solid" data-excsv="1" ${n ? '' : 'disabled'}>${ic('list', 17)}${L('Pobierz Excel', 'Скачать Excel', 'Download Excel')}</button><button class="bl-btn" data-excopy="1" ${n ? '' : 'disabled'}>${ic('copy', 17)}${L('Kopiuj', 'Копировать', 'Copy')}</button><button class="bl-btn" data-expdf="1" ${n ? '' : 'disabled'}>${ic('pdf', 17)}PDF</button></div></div>
</div>`;
}
const _nowExp = nowScreen;
nowScreen = function () { return st.scr === 'exp' ? expScreen() : _nowExp(); };
// «More»: the CSV row becomes «Print and export»
const _moreExp = moreScreen;
moreScreen = function () {
  const h = _moreExp(), i = h.indexOf('data-msheet="csv"'); if (i < 0) return h;
  const a = h.lastIndexOf('<button', i), b = h.indexOf('</button>', i) + 9;
  return h.slice(0, a) + `<button class="mrow" data-scr="exp"><span class="mic2">${ic('pdf', 20)}</span><span class="mt"><b>${L('Druk i eksport', 'Печать и экспорт', 'Print and export')}</b><small>${L('PDF, tabele, Excel', 'PDF, таблицы, Excel', 'PDF, tables, Excel')}</small></span><span class="chev">${ic('chev', 16, 2.4)}</span></button>` + h.slice(b);
};
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); if (st.scr === 'exp') document.querySelectorAll('.bl-nav [data-scr=more], .pc-rail [data-scr=more]').forEach(b => b.setAttribute('aria-current', 'page')); }; });
document.addEventListener('click', e => {
  if (st.scr !== 'exp') return;
  const t = e.target, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  const s = t.closest('[data-exset]'); if (s) { stop(); EXP.set = s.dataset.exset; expSave(); return render(); }
  const p = t.closest('[data-exper]'); if (p) { stop(); EXP.per = p.dataset.exper; if (EXP.per === 'own' && !EXP.from) { EXP.from = ymd(today0() - 6 * DAY); EXP.to = ymd(Date.now()); } expSave(); return render(); }
  if (t.closest('[data-excsv]')) { stop(); return expDownload(expRows()); }
  if (t.closest('[data-excopy]')) { stop(); const txt = expTsv(expRows());
    return (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => toast(L('Tabela skopiowana — wklej w arkuszu', 'Таблица скопирована — вставь в таблицу', 'Table copied — paste it into the sheet')), () => toast(L('Nie udało się skopiować', 'Не удалось скопировать', 'Could not copy'))); }
  if (t.closest('[data-expdf]')) { stop(); const rows = expRows(), title = EXP_SETS().find(x => x[0] === EXP.set)[1] + (EXP.set === 'log' ? ' · ' + expPerLabel() : '');
    st.rep = {title: title + ' — ' + fDateY(Date.now()), html: `<div class="rphead"><div><p class="rpkind">${L('Tabela', 'Таблица', 'Table')}</p><h1>${esc(title)}</h1><p class="rpmuted">${rows.length - 1} ${L('wierszy', 'строк', 'rows')}</p></div></div>${expTable(rows)}${repFoot()}`}; return render(); }
  if (t.closest('[data-exsp]')) { stop(); const sel = document.getElementById('exsp'), sp = sel && spBy(sel.value); if (sp) { EXP.sp = sp.id; expSave(); repOpen(spDoc, sp); } return; }
}, true);
document.addEventListener('change', e => { const dt = e.target.closest && e.target.closest('[data-exd]'); if (dt && st.scr === 'exp') { EXP[dt.dataset.exd] = dt.value; expSave(); setTimeout(render, 0); return; } });
if (!BirdLog.icons.copy) BirdLog.icons.copy = '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>';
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
