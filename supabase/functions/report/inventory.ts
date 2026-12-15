// One immutable inventory for both mail and Word. Only explicitly labelled import fields leave the card.
type Item = Record<string, any>;
type Inventory = { title: string; rows: string[][]; download: string };
const html = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const norm = (v: string) => String(v || "").trim().toLowerCase();
const key = (department: string, name: string) => department + ":" + norm(name);
const headers = {
  pl: ["Lp.", "Nr ZIMS", "Nr KW", "Data", "Gatunek", "Łacina", "Stan zwierzęcia", "Płeć", "Masa c.", "Ad/eut/?", "Pokój"],
  ru: ["№", "№ ZIMS", "№ KW", "Дата", "Вид", "Латынь", "Состояние животного", "Пол", "Масса", "Ad/eut/?", "Помещение"],
  en: ["No.", "ZIMS No.", "KW No.", "Date", "Species", "Latin name", "Animal condition", "Sex", "Weight", "Ad/eut/?", "Room"],
};

export function inventory(lang: keyof typeof headers, departments: string[], date: string,
  animals: Item[], species: Item[], places: Item[], records: Item[]): Inventory {
  const tr = (pl: string, ru: string, en: string) => lang === "ru" ? ru : lang === "en" ? en : pl;
  const dep = (d: string) => d === "cites" ? "CITES" : tr("Ptaszarnia", "Птичник", "Bird House");
  const title = tr("Spis zwierząt", "Список животных", "Animal inventory") + " · " + departments.map(dep).join(", ") + " · " + date;
  const download = tr("Pobierz Word (.docx) · 7 dni", "Скачать Word (.docx) · 7 дней", "Download Word (.docx) · 7 days");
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
    const zims = a.ring?.match(/^Nr\s+ZIMS:\s*(.+)$/i)?.[1] || field("nr zims");
    const kw = a.name.match(/Nr\s+KW:\s*(.+)$/i)?.[1] || field("nr kw");
    const name = s?.["name_" + lang] || s?.name_pl || a.name.split(/\s+-\s+Nr KW:/i)[0];
    const arrived = String(a.arrived || field("data w spisie")).replace(/^(\d{4})-(\d\d)-(\d\d).*$/, "$3.$2.$1");
    return ["", zims, kw, arrived, name, s?.latin || "", field("stan / uwagi"), sex,
      weights.get(k) || field("masa w spisie"), field("sekcja w spisie") || dep(a.department),
      path.join(" / ") || room || field("pomieszczenie w spisie")].map(String);
  });
  const sort = new Intl.Collator(lang, {numeric: true});
  rows.sort((a,b) => sort.compare(a[4],b[4]) || sort.compare(a[2],b[2]));
  rows.forEach((r,i) => r[0] = String(i + 1));
  return {title, rows: [headers[lang], ...rows], download};
}

export function inventoryMail(inv: Inventory, url: string) {
  const {title, rows, download} = inv;
  const link = '<a style="display:inline-block;background:#14624f;color:white;padding:10px 14px;border-radius:8px;font-weight:bold" href="' + html(url) + '">' + html(download) + '</a>';
  const grid = rows.map((row,i) => {
    const tag = i ? "td" : "th";
    return '<tr bgcolor="' + (!i ? "#cfe8df" : i % 2 ? "#ffffff" : "#eef6f3") + '"><' + tag + '>' +
      row.map(html).join('</' + tag + '><' + tag + '>') + '</' + tag + '></tr>';
  }).join("");
  return {link, table: '<h2 style="font-size:18px">' + html(title) + '</h2>' + link +
    '<div style="overflow-x:auto;margin:12px 0 24px"><table cellpadding="5" cellspacing="0" style="font:12px Arial;text-align:left;border-collapse:collapse;min-width:880px">' + grid + '</table></div>',
    text: [title, download + " · " + url, ...rows.map(r => r.join("\t"))].join("\n") + "\n"};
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
  return new Blob([...parts, ...cen, new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cs), ...u32(off), ...u16(0)])], {type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}

export function inventoryWord({title, rows}: Inventory) {
  // A4 landscape, 720 twips on either side.
  const widths = [510,1250,880,1240,2100,2080,2490,1050,990,1050,1758];
  const xml = (s: string) => html(s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ""));
  const grid = widths.map(w => `<w:gridCol w:w="${w}"/>`).join("");
  const body = rows.map((row,i) => {
    const shade = !i ? "104C40" : i % 2 ? "FFFFFF" : "EAF4F0";
    const cells = row.map((v,j) => `<w:tc><w:tcPr><w:tcW w:w="${widths[j]}" w:type="dxa"/><w:shd w:fill="${shade}"/></w:tcPr>
<w:p><w:pPr><w:spacing w:before="65" w:after="65"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>${i ? "" : "<w:b/>"}${j === 5 && i ? "<w:i/>" : ""}<w:color w:val="${i ? "193831" : "FFFFFF"}"/><w:sz w:val="17"/></w:rPr><w:t xml:space="preserve">${xml(v)}</w:t></w:r></w:p></w:tc>`).join("");
    return `<w:tr><w:trPr><w:cantSplit/>${i ? "" : "<w:tblHeader/>"}</w:trPr>${cells}</w:tr>`;
  }).join("");
  const doc = `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
<w:p><w:r><w:rPr><w:b/><w:color w:val="104C40"/><w:sz w:val="28"/></w:rPr><w:t>ZooJournal · ${xml(title)}</w:t></w:r></w:p>
<w:tbl><w:tblPr><w:tblW w:w="15398" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>${grid}</w:tblGrid>${body}</w:tbl>
<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return xlZip([
    ["[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ["_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ["word/document.xml", doc],
  ]);
}
