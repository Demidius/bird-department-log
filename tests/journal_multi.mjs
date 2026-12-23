// Run with node tests/journal_multi.mjs. Exercise save and list without a live database.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js = name => readFileSync(new URL('../v2/js/' + name + '.js', import.meta.url), 'utf8');
const rec = [], an = Array.from({length:10}, (_,i)=>({id:String(i), name:'Bird '+i, department:'ptaszarnia',species_id:i<2?'a':'b'}));
const st = {multi:new Set(an.map(a=>a.id)), add:{kind:'obs', target:'multi',fv:{},note:'Shared <note>',files:[]}};
const time=1797340377783;
const ctx = vm.createContext({D:{rec,an,com:new Map()},st,lang:'pl',DAY:86400000,
  F:()=>st.add, tgt:()=>an, atMs:()=>time, getP:()=>'', buildF:()=>({}), clean:x=>x,
  uuid:()=> 'batch-one',render(){},toast(){},errText:e=>{throw e},
  addRecord:async(k,bird,sp,f,note,at)=>{
    const r={id:'rec'+rec.length,k,bird,sp,f,note,at,department:'ptaszarnia',by:'staff',created:time+rec.length*200};
    rec.push(r);return r;
  },
  hooksOf:()=>[],scLegacy:()=>false,scValid:()=>true,L:p=>p,key:x=>x.toLowerCase(),spBy:x=>x,spName:x=>'Species '+x,suffix:a=>a.name,
  esc:x=>String(x).replaceAll('<','&lt;').replaceAll('>','&gt;'),ic:()=>'',badge:()=>'',anInit:()=>'B',
  dayKey:()=>1,relDay:()=>'Today',fTime:()=>'14:12',nameOf:()=>'Staff',recTitle:()=>'Observation',
  kGroup:()=> 'obs',kIcon:()=>'',recHTML:()=> 'single',batchHTML:()=> 'plan'});
const forms=js('forms'), views=js('views');
vm.runInContext([js('plans').split('\n').find(l=>l.startsWith('const nAnimals =')),
  forms.slice(forms.indexOf('const fullNote ='),forms.indexOf('function uniqName')),
  views.slice(views.indexOf('function journalRows'),views.indexOf('function logsScreen'))].join('\n'),ctx);
await ctx.saveForm();
assert.equal(rec.length,10);
assert.ok(rec.every(r=>r.f.multiId==='batch-one'));
const render=list=>ctx.journalDays(ctx.journalRows(list));
const wide=render(rec);
assert.equal((wide.match(/<article/g)||[]).length,1);
assert.equal((wide.match(/data-ani=/g)||[]).length,10);
assert.match(wide,/10 zwierząt/);
assert.match(wide,/Species a, Species b/);
assert.equal(wide.split('Shared &lt;note&gt;').length,2);
assert.match(render([rec[0]]),/single$/);
const pair=rec.slice(0,2).map(r=>({...r,f:{}}));
assert.match(render(pair),/<details><summary>.*2 zwierzęta/);
for (const diff of [{at:time+1},{by:'other'},{note:'different'},{department:'other'},{bird:pair[0].bird},{f:{w:100}},{f:{dose:'2'}},{f:{multiId:'separate'}},{created:time+60000}]) {
  assert.equal(ctx.journalRows([pair[0],{...pair[1],...diff}]).length,2);
}
assert.equal(ctx.journalRows(pair.map(r=>({...r,at:time-783}))).length,2);
assert.equal(ctx.journalRows([...rec,{...rec[1],note:'individual'}]).length,2);
assert.match(render(pair.map(r=>({...r,f:{plan:'p',batch:'p1'}}))),/plan$/);
console.log('Journal tests passed');
