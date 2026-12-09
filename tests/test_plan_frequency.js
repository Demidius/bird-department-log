const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync('v2/js/plans.js', 'utf8');
const start = src.indexOf('const pDay ='), end = src.indexOf('/* ---------- expected events:');
assert(start >= 0 && end > start);
const animals = [{id:'a',name:'A'}, {id:'b',name:'B'}];
let today = new Date(2026, 11, 9).getTime();
const context = {D: {rec: []}, Date, Math, Set, String, Number,
  today0: () => today, midnight: t => new Date(new Date(t).getFullYear(),new Date(t).getMonth(),new Date(t).getDate()).getTime(),
  ymd: t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; },
  anByName: n => animals.find(a => a.name === n), key: x => String(x || '').toLowerCase(),
  L: (pl,ru,en) => en, OPT: {wday: () => []},
};
vm.createContext(context);
vm.runInContext(src.slice(start,end)+'\nthis.x={plOccs,plState,plRequired,plWhen};', context);
const x = context.x, p = {id:'plan',at:today,f:{pm:4, n:1, unit:0, s:'2026-12-09', freqmode:1, times_per:2, ani:['A','B']}};
let occ = x.plOccs(p, today)[0];
assert.equal(occ.key,'2026-12-07');assert.equal(occ.to,new Date(2026,11,13).getTime());
assert.equal(x.plWhen(p.f),'2 times per week');assert.equal(x.plState(p,occ).todo.length,2);
const add=(id,bird,key=occ.key)=>context.D.rec.push({id,k:'proc',bird,at:today,f:{plan:p.id,occ:key}});
add('1','A'); assert.equal(x.plState(p,occ).todo.length,2);
add('2','A'); assert.equal(x.plState(p,occ).have.length,1); assert.equal(x.plState(p,occ).todo[0].name,'B');
add('3','B');assert.equal(x.plState(p,occ).todo.length,1);add('4','B');assert.equal(x.plState(p,occ).todo.length,0);
context.D.rec.pop();assert.equal(x.plState(p,occ).todo.length,1);
let next=x.plOccs(p,new Date(2026,11,15).getTime())[1];assert.equal(next.key,'2026-12-14');assert.equal(x.plState(p,next).todo.length,2);
p.f.unit=1;p.f.times_per=3;occ=x.plOccs(p,today)[0];assert.equal(occ.key,'2026-12-01');assert.equal(occ.to,new Date(2026,11,31).getTime());assert.equal(x.plWhen(p.f),'3 times per month');assert.equal(x.plState(p,occ).todo.length,2);
p.f.freqmode=0;p.f.n=2;assert.equal(x.plRequired(p),1);assert(x.plWhen(p.f).includes('every 2 months'));
console.log('Weekly and monthly frequencies, partial completion, undo and legacy schedules: OK');
