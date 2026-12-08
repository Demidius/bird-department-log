const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const source = fs.readFileSync('v2/js/ux2.js', 'utf8');
const start = source.indexOf('const _taskHTMLScoreUndo = taskHTML;');
const end = source.indexOf('\n};', start) + '\n};'.length;
assert(start >= 0 && end > start);

const day = new Date(); day.setHours(0, 0, 0, 0);
const now = day.getTime() + 15 * 60 * 60 * 1000;
const watch = {id: 'watch-1', bird: 'bird', department: 'cites', at: day.getTime() - 1000};
const score = (id, offset, extra = {}) => ({id, bird: 'bird', department: 'cites', k: 'score',
  at: day.getTime() + offset, by: 'me', f: {of: watch.id}, ...extra});
const data = {rec: []};
let writable = true, watches = [{r: watch}];
const context = {D: data, Date: class extends Date { static now() { return now; } },
  taskHTML: x => x.act === 'score' ? `<div class="bl-task"><div class="acts"><button class="bl-btn icon" data-wmenu="${x.watch.id}">...</button></div></div>` : '<div class="bl-task"><span>done</span></div>',
  activeWatches: () => watches, canWrite: () => writable, canEditRec: r => r.by === 'me',
  today0: () => day.getTime(), key: s => s.toLowerCase(), esc: s => s,
  L: (pl, ru, en) => en, ic: () => '<svg></svg>'};
vm.createContext(context);
vm.runInContext(source.slice(start, end), context);
const render = (act = '') => vm.runInContext(`taskHTML({watch: ${JSON.stringify(watch)}, act: '${act}'})`, context);

assert(!render().includes('data-undorec'));
data.rec = [score('old', 1000), score('latest', 2000), score('other-dept', 3000, {department: 'ptaszarnia'})];
assert(render().includes('data-undorec="latest"'));
assert(render('score').includes('data-undorec="latest"'));
assert(render('score').indexOf('data-undorec') < render('score').indexOf('data-wmenu'));
data.rec[1].by = 'someone-else';
assert(!render().includes('data-undorec'));
writable = false;
assert(!render().includes('data-undorec'));
writable = true;
data.rec = [score('unlinked', 2000, {f: {}})];
assert(render().includes('data-undorec="unlinked"'));
watches = [{r: watch}, {r: {...watch, id: 'watch-2'}}];
assert(!render().includes('data-undorec'));
data.rec = [score('other-watch', 3000, {f: {of: 'watch-2'}})];
assert(!render().includes('data-undorec'));
data.rec = [score('future', 16 * 60 * 60 * 1000)];
assert(!render().includes('data-undorec'));

// Exercise the real shared undo click branch and verify only the score is removed.
const main = fs.readFileSync('v2/js/main.js', 'utf8');
const branch = main.split('\n').find(line => line.includes('if (d.undorec)'));
assert(branch);
data.rec = [watch, score('actual', 2000)];
context.dropRecord = async id => { data.rec = data.rec.filter(r => r.id !== id); };
context.toast = () => {}; context.errText = String; context.render = () => 'rendered';
context.d = {undorec: 'actual'};
(async () => {
  assert.equal(await vm.runInContext(`(async () => { ${branch} })()`, context), 'rendered');
  assert.equal(data.rec.length, 1);
  assert.equal(data.rec[0].id, watch.id);
  assert(!render().includes('data-undorec'));
  console.log('Score undo: rendering, permissions, isolation and actual undo action OK');
})().catch(error => { console.error(error); process.exitCode = 1; });
