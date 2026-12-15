// node --experimental-strip-types tests/report_inventory.mjs [output.xlsx]
import assert from "node:assert/strict";
import {writeFile} from "node:fs/promises";
import {inventory, inventoryMail, inventoryExcel} from "../supabase/functions/report/inventory.ts";
const a = {name:"Agama - Nr KW: 01/26", department:"cites", species_id:1, sex:"f",
  note:"Nr ZIMS: 001\nData w spisie: 2026-03-01\nStan / uwagi: <A> & B\nMasa w spisie: 610\nPRIVATE", encl:"1"};
const animals = [a, {...a, status:"out"}, {...a, department:"ptaszarnia"},
  {name:"Żółw", department:"cites", grp:{u:3}}];
const species = [{id:1, name_pl:"Agama", latin:"Agama sp."}];
const places = [{id:1,name:"2",department:"cites",parent_id:2},{id:2,name:"CITES",department:"cites"}];
const event = {bird:a.name, department:"cites", event_at:"2026-12-01", type:"expo", f:{to:"2",w:650,wu:"g"}};
for (const lang of ["pl","ru","en"]) {
  const inv = inventory(lang, ["cites"], "15.12.2026", animals, species, places, [event, {...event,department:"ptaszarnia",f:{w:99}}]);
  assert.equal(inv.rows.length,3);
  assert.deepEqual(inv.rows[1].slice(0,7),["1","001","01/26","01.03.2026","Agama","Agama sp.","<A> & B"]);
  assert.deepEqual(inv.rows[1].slice(8),["650 g","CITES","CITES / 2"]);
  assert.match(inv.rows[2][7],/× 3/);
  const mail = inventoryMail(inv);
  assert.ok(mail.table.includes("&lt;A&gt; &amp; B"));
  assert.ok(!mail.text.includes("PRIVATE"));
  const doc = inventoryExcel(inv);
  assert.equal(doc.type,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  assert.ok(mail.table.includes(".xlsx") && mail.text.includes(".xlsx"));
  assert.doesNotMatch(mail.table + mail.text, /href=|7 (dni|дней|days)/);
  assert.ok(doc.size > 1000);
  if (process.argv[2] && lang === "pl") await writeFile(process.argv[2],new Uint8Array(await doc.arrayBuffer()));
}
assert.equal(inventory("pl",["cites"],"",[a],[],[],[]).rows[1][8],"610");
console.log("Inventory passed");
