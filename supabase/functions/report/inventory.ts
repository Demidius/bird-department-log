// One immutable inventory for both mail and Excel. Only explicitly labelled import fields leave the card.
type Item = Record<string, any>;
type Inventory = { title: string; rows: string[][]; attachmentNote: string };
const html = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const norm = (v: string) => String(v || "").trim().toLowerCase();
const key = (department: string, name: string) => department + ":" + norm(name);
const headers = {
  pl: ["", "nr zims", "nr kw", "data", "gatunek", "łacina", "stan zwierzęcia", "płeć", "masa c.", "ad/eut/?", "pokój"],
  ru: ["№", "№ ZIMS", "№ KW", "Дата", "Вид", "Латынь", "Состояние животного", "Пол", "Масса", "Ad/eut/?", "Помещение"],
  en: ["No.", "ZIMS No.", "KW No.", "Date", "Species", "Latin name", "Animal condition", "Sex", "Weight", "Ad/eut/?", "Room"],
};

export function inventory(lang: keyof typeof headers, departments: string[], date: string,
  animals: Item[], species: Item[], places: Item[], records: Item[]): Inventory {
  const tr = (pl: string, ru: string, en: string) => lang === "ru" ? ru : lang === "en" ? en : pl;
  const dep = (d: string) => d === "cites" ? "CITES" : tr("Ptaszarnia", "Птичник", "Bird House");
  const title = tr("Spis zwierząt", "Список животных", "Animal inventory") + " · " + departments.map(dep).join(", ") + " · " + date;
  const attachmentNote = tr("Plik Excel (.xlsx) w załączniku", "Файл Excel (.xlsx) во вложении", "Excel file (.xlsx) attached");
  const sp = new Map(species.map(s => [s.id, s]));
  const byId = new Map(places.map(p => [p.id, p]));
  const byName = new Map(places.map(p => [key(p.department, p.name), p]));
  const moves = new Map<string, Item>(), weights = new Map<string, string>();
  // Records ordered by event_at, id ascending.
  for (const r of records) {
    const k = key(r.department, r.bird), f = r.f || {};
    if ((f.k || r.type) === "expo" && f.to) moves.set(k, r);
    if (f.w != null && f.w !== "" && !f.place) weights.set(k, f.w + " " + (f.wu || "kg"));
  }
  const rows = animals.filter(a => a.status !== "out" && departments.includes(a.department)).map(a => {
    const fields = new Map<string, string>();
    for (const line of String(a.note || "").split(/\r?\n/)) {
      const i = line.indexOf(":");
      if (i > 0) fields.set(norm(line.slice(0, i)), line.slice(i + 1).trim());
    }
    const field = (label: string) => fields.get(label) || "";
    const k = key(a.department, a.name), s = sp.get(a.species_id), move = moves.get(k);
    const room = move && Date.parse(move.event_at) >= (a.encl_at ? Date.parse(a.encl_at) : 0) ? move.f.to : a.encl;
    let place = byName.get(key(a.department, room));
    const path: string[] = [], seen = new Set();
    while (place && place.department === a.department && !seen.has(place.id)) {
      seen.add(place.id);
      path.unshift(place.names?.find((n: Item) => n.l === lang && n.v)?.v || place.name);
      place = byId.get(place.parent_id);
    }
    const g = a.grp;
    const count = g && (g.unk ? "?" : (g.about ? "≈" : "") + ["m","f","u","j"].reduce((n, x) => n + Number(g[x] || 0), 0));
    const sex = g ? tr("grupa", "группа", "group") + " × " + count :
      a.sex === "m" ? tr("samiec", "самец", "male") : a.sex === "f" ? tr("samica", "самка", "female") : field("płeć w spisie");
    // real fields first (migration 20261219_animal_ids); the old places stay as a fallback for cards not moved yet
    const zims = String(a.zims || "").trim() || a.ring?.match(/^(?:Nr\s+)?ZIMS:?\s*(.+)$/i)?.[1] || field("nr zims");
    const kw = String(a.kw || "").trim() || a.name.match(/\s-\s*(?:Nr\s+)?KW\b\s*(?:nr\.?)?\s*:?\s*(.+)$/i)?.[1] || field("nr kw");
    const name = s?.["name_" + lang] || s?.name_pl || a.name.split(/\s+-\s+Nr KW:/i)[0];
    const arrived = String(a.arrived || field("data w spisie")).replace(/^(\d{4})-(\d\d)-(\d\d).*$/, "$3.$2.$1");
    return ["", zims, kw, arrived, name, s?.latin || "", String(a.state || "").trim() || field("stan / uwagi"), sex,
      weights.get(k) || field("masa w spisie"), field("sekcja w spisie") || dep(a.department),
      path.join(" / ") || room || field("pomieszczenie w spisie")].map(String);
  });
  const sort = new Intl.Collator(lang, {numeric: true});
  rows.sort((a,b) => sort.compare(a[4],b[4]) || sort.compare(a[2],b[2]));
  rows.forEach((r,i) => r[0] = String(i + 1));
  return {title, rows: [headers[lang], ...rows], attachmentNote};
}

export function inventoryMail({title, rows, attachmentNote}: Inventory) {
  const grid = rows.map((row,i) => {
    const tag = i ? "td" : "th";
    return '<tr bgcolor="' + (!i ? "#cfe8df" : i % 2 ? "#ffffff" : "#eef6f3") + '"><' + tag + '>' +
      row.map(html).join('</' + tag + '><' + tag + '>') + '</' + tag + '></tr>';
  }).join("");
  return {table: '<h2 style="font-size:18px">' + html(title) + '</h2><p style="font-size:14px">' + html(attachmentNote) + '</p>' +
    '<div style="overflow-x:auto;margin:12px 0 24px"><table cellpadding="5" cellspacing="0" style="font:12px Arial;text-align:left;border-collapse:collapse;min-width:880px">' + grid + '</table></div>',
    text: [title, attachmentNote, ...rows.map(r => r.join("\t"))].join("\n") + "\n"};
}
const XL_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const xlCrc = (b: Uint8Array) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = XL_CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function xlZip(files: string[][]) {
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  const u16 = (v: number) => [v & 255, (v >>> 8) & 255], u32 = (v: number) => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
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

// Match the Spis Zwierząt worksheet. Store identifiers as text even if Excel would infer dates.
export function inventoryExcel({rows}: Inventory) {
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const pkg = "http://schemas.openxmlformats.org/package/2006/relationships";
  const widths = [8.89,12.21875,8.88671875,11.88671875,25.5546875,29.5546875,59.21875,8.88671875,11.109375,17.44140625,11.5546875];
  const cols = widths.map((w,i) => `<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("");
  const data = rows.map((row,i) => {
    const cells = row.map((v,j) => {
      const ref = String.fromCharCode(65+j) + (i+1);
      const style = !i || j === 1 || j === 9 ? 2 : j === 2 ? 3 : 1;
      if (!v) return `<c r="${ref}" s="${style}"/>`;
      if (i && (j === 0 || j === 8 || j === 10) && /^(0|[1-9]\d{0,13})([.,]\d+)?$/.test(v)) {
        return `<c r="${ref}" s="1"><v>${v.replace(",",".")}</v></c>`;
      }
      const date = i && j === 3 && /^(\d\d)\.(\d\d)\.(\d{4})$/.exec(v);
      if (date) {
        const ms = Date.UTC(+date[3], +date[2]-1, +date[1]);
        if (ms >= Date.UTC(1900,2,1) && new Date(ms).toISOString().slice(0,10) === [date[3],date[2],date[1]].join("-")) {
          return `<c r="${ref}" s="4"><v>${ms/86400000+25569}</v></c>`;
        }
      }
      const value = html(v.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,"").replace(/_x([0-9a-f]{4})_/gi,"_x005F_x$1_"));
      return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${value}</t></is></c>`;
    }).join("");
    return `<row r="${i+1}">${cells}</row>`;
  }).join("");
  const sheet = `<worksheet xmlns="${ns}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:K${rows.length}"/><sheetViews><sheetView workbookViewId="0" zoomScale="70"/></sheetViews>
<sheetFormatPr defaultRowHeight="14.4"/><cols>${cols}</cols><sheetData>${data}</sheetData>
<autoFilter ref="B1:K${rows.length}"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/></worksheet>`;
  const formats = [[0,0],[0,0],[1,0],[0,49],[0,14]].map(([font,fmt],i) =>
    `<xf numFmtId="${fmt}" fontId="${font}" fillId="0" borderId="${i ? 1 : 0}" xfId="0" applyFont="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`).join("");
  const styles = `<styleSheet xmlns="${ns}">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>
<borders count="2"><border/><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="5">${formats}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return xlZip([
    ["[Content_Types].xml", `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ["_rels/.rels", `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ["xl/workbook.xml", `<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Spis Zwierząt" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ["xl/_rels/workbook.xml.rels", `<Relationships xmlns="${pkg}"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`],
    ["xl/styles.xml",styles], ["xl/worksheets/sheet1.xml",sheet],
  ]);
}
