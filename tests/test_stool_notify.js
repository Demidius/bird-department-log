const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert');
const code = require('node:module').stripTypeScriptTypes(fs.readFileSync('supabase/functions/notify/index.ts','utf8'));
const section = (a,b) => code.slice(code.indexOf(a),code.indexOf(b,code.indexOf(a)));
const plan = vm.runInNewContext('const DAY=864e5,TZ="Europe/Warsaw";' +
  section('const L =','const wall =') + section('const ymd =','\n') +
  section('const dn =','function liveTasks') + 'plan');
const date = d => Date.parse(d+'T12:00:00Z');
const p = {id:'p',dep:'A',f:{pk:4,s:'2026-11-16',gap:1,gapUnit:2,ani:['One','Two']}};
const w = {recs:[],an:p.f.ani.map(name=>({name,department:'A'}))};
const run = d => plan({...w,now:date(d)},p);
assert(!run('2026-12-16'));
assert(run('2026-12-17'));
w.recs.push({k:'stool',id:'early',dep:'A',bird:'One',at:date('2026-12-15'),f:{}});
assert.equal(run('2026-12-17').note('en'),'No bowel movement recorded · Two');
w.recs.push({k:'stool_delay',dep:'A',bird:'Two',at:date('2026-12-17'),f:{cycle:'start',parentPlan:'p',to:'2026-12-20'}});
assert(!run('2026-12-19'));
assert(run('2026-12-20'));
w.recs.push({k:'stool',id:'new',dep:'A',bird:'Two',at:date('2026-12-18'),f:{}});
assert(!run('2027-01-15'));
assert(run('2027-01-16').note('en').endsWith('· One'));
w.recs.push({k:'plan_x',f:{plan:'p',act:'end'}});
assert(!run('2027-01-20'));
