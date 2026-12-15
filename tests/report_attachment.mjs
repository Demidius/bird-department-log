// Exercise the report builder and the SMTP boundary locally. No network or production credentials.
import assert from "node:assert/strict";
import {readFile, writeFile} from "node:fs/promises";
import {stripTypeScriptTypes} from "node:module";
import * as time from "../supabase/functions/report/period.ts";
import * as inventory from "../supabase/functions/report/inventory.ts";
const source = await readFile(new URL("../supabase/functions/report/index.ts",import.meta.url),"utf8");
const logic = stripTypeScriptTypes(source.split("Deno.serve(")[0].replace(/^import .*$/gm,""));
const captured = [];
const mocks = {
  ...time, ...inventory,
  Deno:{env:{get:key=>key==="OVH_REPORT_PASSWORD"?"mock":undefined}},
  nodemailer:{createTransport:()=>({verify:async()=>true, sendMail:async m=>captured.push(m)})},
};
const {prepare,mailer} = Function(...Object.keys(mocks),logic+"\nreturn {prepare,mailer}")( ...Object.values(mocks));
const db = {from(table){
  const data = table==="collection"?[{department:"cites",name:"TestCard"}]:[];
  const query = new Proxy({}, {get:(_,key)=>key==="range"?()=>({data}):()=>query});
  return query;
}};
for (const test of [true,false]) for (const include_inventory of [true,false]) {
  const sub = {departments:["cites"], kinds:["health"], lang:"pl",freq:"day",hour:21,include_inventory};
  const b = await prepare(db,sub,new Map(),Date.parse("2026-12-15T20:00:02Z"),test);
  await (await mailer(test))("test@example.invalid",b);
  const mail = captured.pop();
  assert.equal(mail.html.includes("TestCard"),include_inventory);
  assert.equal(mail.text.includes("TestCard"),include_inventory);
  assert.doesNotMatch(mail.html+mail.text,/7 dni|Pobierz Excel|report-inventory/);
  assert.equal(mail.attachments?.length||0,include_inventory?1:0);
  if (include_inventory) {
    const file = mail.attachments[0];
    assert.equal(file.filename,"ZooJournal-15.12.2026.xlsx");
    assert.equal(file.contentType,"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    assert.ok(Buffer.isBuffer(file.content) && file.content.includes("TestCard"));
    assert.equal(file.content.readUInt32LE(0),0x04034b50);
    if(process.argv[2]) await writeFile(process.argv[2],file.content);
  }
}
console.log("Attachment tests passed");
