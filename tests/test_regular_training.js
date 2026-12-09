const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync('v2/js/plans.js','utf8');
const begin = src.indexOf('// Separate single training'), end = src.indexOf('function planForm()', begin);
const ent = src.indexOf('async function plEntry('), entEnd = src.indexOf('async function plMark(',ent);
assert(begin >= 0 && end > begin && ent >= 0 && entEnd > ent);
let handler, made = [], form = {}, records = [];
const animal = {id:'a',name:'Bird',species_id:'sp'};
const plan = {id:'p',f:{pk:2,tr:1,pname:'Step on scale',place:'Aviary'}};
const ctx = {stepWhat:()=>'<div><button class="tbtn" data-kind="enr"><span>Training / enrichment</span></button></div>',
  L:(pl,ru,en)=>en,ic:()=>'',kName:()=> 'Training / enrichment',
  document:{addEventListener:(type,fn)=>{if(type==='click')handler=fn;}},F:()=>form,render:()=>{},
  plFind:()=>({p:plan,occ:'2026-12-07'}),anById:()=>animal,st:{},num:Number,toast:()=>{},
  isMammal:()=>false,spBy:()=>({}),plDone:()=>records,plRequired:()=>2,key:x=>String(x).toLowerCase(),
  addRecord:async (kind,bird,sp,f)=>{made.push({kind,bird,sp,f});return {id:'r'}},suffix:()=>'',anTitle:()=>'',Date};
vm.createContext(ctx);vm.runInContext(src.slice(begin,end)+'\n'+src.slice(ent,entEnd)+'\nthis.run=plEntry; this.menu=stepWhat;',ctx);
assert(ctx.menu().includes('One-time training') && ctx.menu().includes('Regular training') && ctx.menu().includes('Enrichment'));
const click = mode => handler({target:{closest:()=>({dataset:{trainingStart:mode}})},preventDefault(){},stopImmediatePropagation(){}});
click('single');assert.equal(form.kind,'enr');assert.equal(form.fv.kind,0);
click('regular');assert.equal(form.kind,'plan');assert.equal(form.fv.tr,1);assert.equal(form.fv.pk,2);
(async()=>{ await ctx.run('p|2026-12-07','a');assert.equal(made[0].kind,'enr');assert.equal(made[0].f.kind,0);assert.equal(made[0].f.item,'Step on scale');assert.equal(made[0].f.plan,'p');assert.equal(made[0].f.via,'Aviary');
  plan.f.tr=undefined; await ctx.run('p|2026-12-07','a');assert.equal(made[1].kind,'proc');assert.equal(made[1].f.pname,'Step on scale');
  console.log('Single training, recurring training and existing procedures: OK'); })().catch(e=>{console.error(e);process.exit(1)});
