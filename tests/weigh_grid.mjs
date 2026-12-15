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
const ctx=vm.createContext({document:{addEventListener(){}},st,D,me:'a',store:pref,
  WHAT:{health:['proc']},KINDS:{},lang:'pl',L:p=>p,esc:String,anLine:a=>a.name,key:x=>x,
  F:()=>st.add,tgt:()=>an,recTitle:()=>'',fieldHTML(){},genericForm(){},saveForm(){},
  uuid:()=>String(++seq),render(){},toast(){},canWrite:()=>true,errText:e=>e.message,
  writeDepartment:d=>d,ic:()=>'',badge:()=>'',kGroup:()=>'',kIcon:()=>'',kName:()=>'Ważenie',
  spName:()=> 'Ara',spBy:x=>x,suffix:a=>a.name,anInit:()=>'',nameOf:()=>'',fTime:()=>'',getP:()=>'',
  sb:{from:()=>({insert(rows){inserts++;return fail?{error:Error('offline')}:{data:null}}})}});
vm.runInContext([...['ymd','num','must'].map(k=>line('base',k)),line('forms','localDT'),line('forms','fullNote'),line('plans','nAnimals'),
  'const fromRec = '+between('base','const fromRec =','const LOAD ='),
  'const recsOf = '+between('model','const recsOf =','// f.via:'),
  js('weigh'),line('weightchart','wcG'),line('weightchart','wcPoints'),
  'function journalRows'+between('views','function journalRows','function logsScreen')].join('\n'),ctx);
const run=s=>vm.runInContext(s,ctx);
const draft=()=>{st.add={target:'multi',kind:'weigh',fv:{},note:'',files:[]};ctx.wgInit(st.add);return st.add};
const f=draft();f.wgUnit='g';
f.weighDays=[{date:'2025-01-01',time:'',weights:{A:'85',B:'90',C:'91'}},
  {date:'2025-01-02',time:'07:38',weights:{A:'88,5',B:'92',C:''}},
  {date:'2025-01-03',time:'',weights:{A:'89',B:'93',C:'-4'}}];
assert.equal(ctx.wgTable(f,an).match(/data-wcell=/g).length,9);
await ctx.saveForm();assert.equal(inserts,0);
f.weighDays[2].weights.C='94';fail=true;await ctx.saveForm();assert.equal(D.rec.length,0);assert.equal(st.add,f);
fail=false;await ctx.saveForm();assert.equal(D.rec.length,8);assert.equal(inserts,2);
assert.equal(D.rec.filter(r=>r.f.nt).length,6);
assert.equal(run('localDT(D.rec[3].at)').slice(-5),'07:38');
const grouped=ctx.journalRows(D.rec);
assert.equal(grouped.length,3);assert.equal(grouped[1].length,2);
assert.match(ctx.sharedJournalHTML(grouped[1]),/88,5 g/);
assert.match(ctx.sharedJournalHTML(grouped[1]),/92 g/);
assert.equal(run('wcPoints(D.an[2]).length'),2);
assert.equal(run('wcPoints(D.an[0])[1].g'),88.5);
assert.equal(draft().wgUnit,'g');ctx.me='b';assert.equal(draft().wgUnit,'kg');
const single=draft();single.weighDays=Array.from({length:4},(_,i)=>({date:'2025-03-0'+(i+1),time:'',weights:{A:'0,1'}}));
assert.equal(ctx.wgRows(single,[an[0]]).length,4);
console.log('Weighing tests passed');
const {stripTypeScriptTypes}=await import('node:module');
const report=readFileSync(new URL('../supabase/functions/report/index.ts',import.meta.url),'utf8');
const lib={...await import('../supabase/functions/report/period.ts'),...await import('../supabase/functions/report/inventory.ts')};
const build=Function(...Object.keys(lib),stripTypeScriptTypes(report.split('Deno.serve(')[0].replace(/^import .*$/gm,''))+'\nreturn build')(...Object.values(lib));
for(const nt of [1,0]){
 const sample={id:'a',bird:'A',k:'weigh',dep:'cites',f:{w:101,wu:'g',nt},at:Date.parse('2025-01-02T11:00Z')};
 const mail=build({departments:['cites'],lang:'pl',freq:'day'},[sample],new Map(),Date.parse('2025-01-01T20:00Z'),Date.parse('2025-01-02T20:00Z'),true);
 for(const body of [mail.html,mail.text])assert.equal(body.includes('12:00'),!nt);
}
console.log('Report time checks passed');
