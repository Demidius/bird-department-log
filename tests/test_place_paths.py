"""Check localized enclosure paths and existing place links without a browser."""
import pathlib
import subprocess

root = pathlib.Path(__file__).resolve().parent.parent
script = r'''
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const model = fs.readFileSync('v2/js/model.js', 'utf8');
const links = fs.readFileSync('v2/js/links.js', 'utf8');
const lines = model.split('\n').filter(line => /^const (plName|plById|plByName|plPath|plPathName) =/.test(line));
assert.equal(lines.length, 5);
const link = links.split('\n').find(line => line.startsWith('const plByText ='));
const ctx = {D: {pl: [
  {id: 'building', name: 'Azyl', names: [{l: 'ru', v: 'Азыль'}, {l: 'en', v: 'Asylum'}]},
  {id: 'aviary', name: 'Woliera 3', parent_id: 'building', names: [{l: 'ru', v: 'Вольер 3'}, {l: 'en', v: 'Aviary 3'}]},
  {id: 'cage', name: 'Klatka', parent_id: 'aviary', names: [{l: 'ru', v: 'Клетка'}]}
]}, lang: 'pl', key: x => String(x || '').trim().toLowerCase()};
vm.createContext(ctx);
vm.runInContext(lines.join('\n') + '\n' + link + '\nthis.test = {plPath, plPathName, plByText};', ctx);
assert.equal(ctx.test.plPathName('Woliera 3'), 'Azyl / Woliera 3');
assert.equal(ctx.test.plPathName('Klatka'), 'Azyl / Woliera 3 / Klatka');
assert.equal(ctx.test.plPathName('Other'), 'Other');
assert.equal(ctx.test.plPathName(''), '');
ctx.lang = 'ru';
assert.equal(ctx.test.plPathName('Woliera 3'), 'Азыль / Вольер 3');
assert.equal(ctx.test.plByText('Азыль / Вольер 3').id, 'aviary');
ctx.lang = 'en';
assert.equal(ctx.test.plPathName('Klatka'), 'Asylum / Aviary 3 / Klatka');
ctx.D.pl[0].parent_id = 'cage';
assert.equal(ctx.test.plPathName('Klatka'), 'Asylum / Aviary 3 / Klatka');
console.log('Place paths and links: OK');
'''
subprocess.run(['node', '-e', script], cwd=root, check=True)
