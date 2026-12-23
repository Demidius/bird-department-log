# Quick structure check (no browser): the module list agrees everywhere.
# The root page and offline shell share the v2 modules.
import re, pathlib, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
html = (ROOT / 'index.html').read_text(encoding='utf-8')
sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
in_html = re.findall(r'<script src="v2/(js/[\w-]+\.js)"></script>', html)
on_disk = sorted('js/' + p.name for p in (ROOT / 'v2' / 'js').glob('*.js'))
in_sw = re.findall(r"'v2/(js/[\w-]+\.js)'", sw)
problems = []
if sorted(in_html) != on_disk: problems.append(f'index.html vs js/: {set(in_html) ^ set(on_disk)}')
if in_sw != in_html: problems.append('sw.js SHELL must list the same js/ files in the same order as index.html')
if len(set(in_html)) != len(in_html): problems.append('a module is listed twice in index.html')
if (ROOT / 'v2' / 'app.js').exists(): problems.append('app.js is back: code lives in js/*.js now')
import subprocess
if subprocess.run([sys.executable, str(ROOT / 'tools' / 'codemap.py'), '--check']).returncode: problems.append('docs/codemap.md is out of date: run python3 tools/codemap.py')
# saveForm / recTitle / recDetails are extended with hook() (base.js), never by wrapping them again
for f in sorted((ROOT / 'v2' / 'js').glob('*.js')):
    for m in re.findall(r'^\s*(saveForm|recTitle|recDetails) = ', f.read_text(encoding='utf-8'), re.M): problems.append(f'{f.name} wraps {m}: use hook() from base.js')
print('modules:', len(in_html))
if problems:
    print('\n'.join(problems)); sys.exit(1)
print('OK')
