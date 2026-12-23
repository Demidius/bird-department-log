// Exercise the production weighing sheet, journal grouping and charts without live data.
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const js=name=>readFileSync(new URL('../v2/js/'+name+'.js',import.meta.url),'utf8');
const line=(name,p)=>js(name).split('\n').find(l=>l.startsWith('const '+p+' ='));
const between=(name,x,y)=>js(name).split(x)[1].split(y)[0];
const an=['A','B','C'].map(id=>({id,name:id,species_id:'s',department:'dep'}));
let seq=0,inserts=0,fail=false;
const pref=new Map(), st={multi:new Set(['A','B','C'])}, D={an,rec:[],com:new Map()};
const events={}, hooks={};
const ctx=vm.createContext({document:{addEventListener(k,fn){events[k]=fn},querySelectorAll:()=>[]},st,D,me:'a',store:pref,
  WHAT:{health:['proc']},KINDS:{},lang:'pl',L:p=>p,LOC:()=>"pl-PL",dayKey:ms=>new Date(ms).toDateString(),esc:String,anLine:a=>a.name,key:x=>x,
  F:()=>st.add,tgt:()=>an,recTitle:()=>'',fieldHTML(){},genericForm(){},hook:(point,kinds,fn)=>{hooks[point]=fn},
  uuid:()=>String(++seq),render(){},toast(){},canWrite:()=>true,errText:e=>e.message,
  writeDepartment:d=>d,ic:()=>'',badge:()=>'',kGroup:()=>'',kIcon:()=>'',kName:()=>'Ważenie',
  spName:()=> 'Ara',spBy:x=>x,suffix:a=>a.name,anInit:()=>'',nameOf:()=>'',fTime:()=>'07:38',getP:()=>'',
  sb:{from:()=>({insert(rows){inserts++;return fail?{error:Error('offline')}:{data:null}}})}});
vm.runInContext([...['ymd','num','must'].map(k=>line('base',k)),line('forms','localDT'),line('forms','fullNote'),line('plans','nAnimals'),
  'const fromRec = '+between('base','const fromRec =','const LOAD ='),
  'const recsOf = '+between('model','const recsOf =','// f.via:'),
  js('weigh'),line('weightchart','wcG'),line('weightchart','wcPoints'),
  'function journalRows'+between('views','function journalRows','function logsScreen')].join('\n'),ctx);
const run=s=>vm.runInContext(s,ctx);
ctx.saveForm=()=>hooks.saveWith(st.add);
const draft=()=>{st.add={target:'multi',kind:'weigh',fv:{},note:'',files:[]};ctx.wgInit(st.add);return st.add};
const f=draft();f.wgUnit='g';
const row=(date,weight,time='')=>({date:'2025-01-0'+date,weight,time});
f.wgItems={A:[row(1,'85'),row(2,'88,5','07:38'),row(3,'89')],B:[row(1,'90'),row(2,'92'),row(3,'93')],C:[row(1,'91'),row(3,'-4')]};
const html=ctx.wgBlocks(f,an);
assert.equal(html.match(/data-wcell=/g).length,8);
assert.equal(html.match(/class="wg-block"/g).length,3);
assert.equal(html.match(/data-wg="add"/g).length,3);
assert(!html.includes('<table'));
assert.equal(ctx.wgMonth('2024-02','2024-02-29','2025-01-03').match(/data-date=/g).length,29);
const dec=ctx.wgMonth('2026-12','2026-12-16','2026-12-16');
assert.equal(dec.match(/data-date=/g).length,31);
assert.equal(dec.match(/<i><\/i>/g).length,1);
assert.match(dec,/data-date="2026-12-17"[^>]+disabled/);
assert.match(dec,/data-date="2026-12-16"[^>]+aria-pressed="true"/);
await ctx.saveForm();assert.equal(inserts,0);
f.wgItems.C[1].weight='94';fail=true;await ctx.saveForm();assert.equal(D.rec.length,0);assert.equal(st.add,f);
fail=false;await ctx.saveForm();assert.equal(D.rec.length,8);assert.equal(inserts,2);
assert.equal(D.rec.filter(r=>r.f.nt).length,7);
assert.equal(run('localDT(D.rec[1].at)').slice(-5),'07:38');
const grouped=ctx.journalRows(D.rec);
assert.equal(grouped.length,3);assert.equal(grouped[1].length,2);
assert.match(ctx.sharedJournalHTML(grouped[1]),/88,5 g · 07:38/);
assert.match(ctx.sharedJournalHTML(grouped[1]),/92 g/);
assert.equal(run('wcPoints(D.an[2]).length'),2);
assert.equal(run('wcPoints(D.an[0])[1].g'),88.5);
assert.equal(draft().wgUnit,'g');ctx.me='b';assert.equal(draft().wgUnit,'kg');
const single=draft();single.wgItems={A:Array.from({length:4},(_,i)=>row(i+1,'0,1'))};
assert.equal(ctx.wgRows(single,[an[0]]).length,4);
single.wgItems.A.push(row(4,'0,2','18:10'));
assert.equal(ctx.wgRows(single,[an[0]]).length,5);
single.wgItems.A.push(row(4,'0,3','18:10'));
assert.throws(()=>ctx.wgRows(single,[an[0]]),/Powt/);
const two=draft();
ctx.wgBlocks(two,an.slice(0,2));
const click=(wg,owner,index)=>events.click({preventDefault(){},stopImmediatePropagation(){},target:{closest:()=>({dataset:{wg,owner,index}})}});
for (const owner of ['A','B','A']) await click('add',owner);
assert.equal(two.wgItems.A.length,3);
assert.equal(two.wgItems.B.length,2);
events.input({target:{dataset:{owner:'B',wcell:'1'},value:'0,147'}});
assert.equal(two.wgItems.B[1].weight,'0,147');
await click('remove','A','1');
assert.equal(two.wgItems.A.length,2);
assert.equal(two.wgItems.B[1].weight,'0,147');
assert.equal(ctx.wgRows(two,an).length,1);
for (const locale of ['ru-RU','en-GB','pl-PL']) {
  ctx.LOC=()=>locale;
  const month=ctx.wgMonth('2026-03','2026-03-19','2026-12-10');
  assert.equal(month.match(/<i><\/i>/g).length,6);
  assert.equal(month.match(/data-date=/g).length,31);
}
console.log('Weighing tests passed');
const {stripTypeScriptTypes}=await import('node:module');
const report=readFileSync(new URL('../supabase/functions/report/index.ts',import.meta.url),'utf8');
const lib={...await import('../supabase/functions/report/period.ts'),...await import('../supabase/functions/report/inventory.ts')};
const build=Function(...Object.keys(lib),stripTypeScriptTypes(report.split('Deno.serve(')[0].replace(/^import .*$/gm,''))+'\nreturn build')(...Object.values(lib));
for(const nt of [1,0]){
 const sample={id:'a',bird:'A',k:'weigh',dep:'cites',f:{w:101,wu:'g',nt},at:Date.parse('2025-01-02T11:00Z')};
 const mail=build({departments:['cites'],kinds:['health'],lang:'pl',freq:'day'},[sample],new Map(),Date.parse('2025-01-01T20:00Z'),Date.parse('2025-01-02T20:00Z'),true);
 for(const body of [mail.html,mail.text])assert.equal(body.includes('12:00'),!nt);
}
console.log('Report time checks passed');
