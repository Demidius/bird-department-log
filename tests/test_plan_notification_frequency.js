const fs=require('fs'), vm=require('vm'), assert=require('assert');
const src=fs.readFileSync('supabase/functions/notify/index.ts','utf8');
const a=src.indexOf('function plan(w: World, p: Rec): Task | null {'), b=src.indexOf('\nfunction liveTasks',a); assert(a>=0&&b>a);
let code=src.slice(a,b).replace('function plan(w: World, p: Rec): Task | null', 'function plan(w, p)').replace(/: string/g,'').replace(/: Occ/g,'').replace(/: number/g,'').replace(/: Lang/g,'').replace(/ as Row\[\]/g,'').replace(/: \(\(lang\) => string\) \| null/g,'').replace(/head: \(lang\) => string/g,'head');
const context={Math,Array,Set,Number,key:s=>String(s||'').toLowerCase(),dn:()=>100,ymd:()=>'',L:(_lang,pl,ru,en)=>en,ds:()=> '2026-12-13',planOccs:()=>[{key:'2026-12-07',from:100,to:106,day:false,skip:false}]};vm.createContext(context);vm.runInContext(code+'\nthis.plan=plan;',context);
const p={id:'p',f:{pm:4,freqmode:1,times_per:2,ani:['A']}}, w={now:1,an:[{name:'A'}],recs:[]};
assert(context.plan(w,p));w.recs.push({k:'proc',bird:'A',f:{plan:'p',occ:'2026-12-07'}});assert(context.plan(w,p));w.recs.push({k:'proc',bird:'A',f:{plan:'p',occ:'2026-12-07'}});assert.equal(context.plan(w,p),null);w.recs.pop();assert(context.plan(w,p));p.f.freqmode=0;assert.equal(context.plan(w,p),null);console.log('Notification completion counts: OK');
