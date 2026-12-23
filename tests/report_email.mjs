// Node 24, no network. Exercise the same HTML/text renderer used by tick and test.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import assert from 'node:assert/strict';
const read = name => readFileSync(new URL('../supabase/functions/report/' + name, import.meta.url), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
const raw = read('period.ts') + '\n' + read('index.ts');
const code = stripTypeScriptTypes(raw);
const { build, recordsFor, period, attachCards } = new Function('Deno', code +
  '\nreturn { build, recordsFor, period, attachCards };')({ serve() {} });

const sub = { lang: 'pl', freq: 'day', hour: 0, departments: ['cites','ptaszarnia'], kinds: ['health','obs'] };
const now = Date.parse('2026-12-14T11:00:00Z');
const {start,end} = period(sub, now);
const prof = new Map([['a',{display_name:'A & B'}],['b',{login:'second'}]]);
const name = 'Test - Nr kw: 11/26';
const animals = [
  {name, department:'cites', id:'first'},
  {name, department:'ptaszarnia', id:'elsewhere'},
  {name:'Test - Nr kw: 30/26', department:'cites', id:'other'},
];
const rec = (n, bird, type, f={}, note='') => ({ id:'r'+n, bird, type, f, note, department:'cites',
  event_at:new Date(start+3600000+n*60000).toISOString(), created_by:'a' });
const records = [
  rec(1,name,'obs',{},'<img src=x>\nnotes'),
  rec(2,animals[2].name,'obs',{},'second animal'),
  rec(3,' '+name.toUpperCase(),'obs',{k:'tdose',drug:'Example'},'Example 11-15.XII'),
  rec(4,name,'hatch',{},'excluded'),
];
const db = { from(table) {
  const q = { select(){return q}, in(key, deps){ assert.equal(key,'department'); assert.deepEqual(deps,sub.departments); return q },
    gte(){return q}, lt(){return q}, order(){return q}, range(){return { data:table==='records'?records:animals }} };
  return q;
}};
const rows = await recordsFor(db, sub, start, end);
assert.deepEqual(rows.map(r=>r.card),['first','other','first']);
for (const [lang,action] of [['pl','Otwórz kartę zwierzęcia'],['ru','Перейти к карточке животного'],['en','Open animal record']]) {
  const {html,text,count,subject} = build({...sub,lang},rows,prof,start,end,true);
  assert.equal(count,3);
  assert.ok(subject.startsWith('[test] ') && subject.includes('13.12.2026'));
  assert.equal(html.split(action).length-1,2);
  assert.equal(text.split(action).length-1,2);
  assert.equal(html.match(/\?a=first"/g).length,1);
  assert.ok(text.includes('https://zoojournal.pl/?a=other'));
  assert.ok(html.indexOf('rec:r1') < html.indexOf('rec:r3') && html.indexOf('rec:r3') < html.indexOf('rec:r2'));
  assert.match(html,/&lt;img src=x&gt;<br>notes/);
  assert.match(html,/A &amp; B/);
  assert.doesNotMatch(html,/elsewhere|excluded|<img|<script|<button|<select|undefined|NaN|Rozród/);
  assert.equal(html.match(/Example/g).length,1);
  assert.ok(html.includes('11-15.XII'));
  assert.ok(html.includes('11/26') && html.includes('30/26'));
}
const mixed = [
  {...rows[0],card:null,by:'b',f:{place:'Enclosure & test'}},
  {...rows[0],card:null,k:'dept',bird:'—'},
  {...rows[1],card:null},
  {...rows[0],card:null,dep:'ptaszarnia'},
];
attachCards(mixed,[...animals,{...animals[2],id:'duplicate'}]);
assert.deepEqual(mixed.map(r=>r.card),[null,null,null,'elsewhere']);
const mixedMail = build(sub,mixed,prof,start,end,false);
assert.doesNotMatch(mixedMail.subject,/\[test\]/);
assert.match(mixedMail.html,/Enclosure &amp; test/);
assert.match(mixedMail.html,/second/);
assert.equal(mixedMail.html.match(/\?a=/g).length,1);
assert.match(build(sub,[],prof,start,end,false).html,/Brak wpisów/);
for (const freq of ['week','month']) {
  const {start:s,end:e} = period({freq,hour:0,weekday:0,month_day:14},now);
  const msg = build({...sub,freq},rows,prof,s,e,false);
  assert.match(msg.html,/13\.12\.2026<\/span>01:01/);
  assert.match(msg.subject,/ - 14\.12\.2026 00:00/);
}
const long = build(sub,Array(401).fill(rows[0]),prof,start,end,false);
assert.equal(long.count,401);
assert.equal(long.html.match(/\?n=rec:/g).length,400);
assert.match(long.html,/400 z 401/);
console.log('Report HTML, text, department isolation and links passed');
