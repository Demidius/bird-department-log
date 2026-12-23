#!/usr/bin/env python3
"""Writes docs/codemap.md: which module (v2/js/*.js) declares and which one overrides (wraps) which top-level names,
and the chain of overrides of every wrapped function in load order.
Run after adding/removing modules, top-level functions or wrappers:  python3 tools/codemap.py
tests/test_modules.py fails when the map is out of date."""
import collections, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DECL = re.compile(r'^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)', re.M)
WRAP = re.compile(r'^\s*(?:window\.)?([A-Za-z_$][\w$]*) = (?:async\s*)?(?:function\b|\([^)]*\) =>|[A-Za-z_$][\w$]* =>)', re.M)
HOOK = re.compile(r"\bhook\('([\w$]+)'")


def modules():
    return re.findall(r'<script src="v2/js/([\w-]+)\.js"></script>', (ROOT / 'index.html').read_text(encoding='utf-8'))


def scan():
    decl, wrap, hooks, first = {}, {}, {}, {}
    for m in modules():
        src = (ROOT / 'v2' / 'js' / f'{m}.js').read_text(encoding='utf-8')
        first[m] = src.split('\n', 1)[0].lstrip('/* ').strip()
        decl[m] = [a or b for a, b in DECL.findall(src)]
        wrap[m] = WRAP.findall(src)
        hooks[m] = HOOK.findall(src)
    owner = {}
    for m, names in decl.items():
        for n in names:
            owner.setdefault(n, m)
    wrap = {m: list(dict.fromkeys(n for n in names if n in owner)) for m, names in wrap.items()}
    return first, decl, wrap, hooks, owner


def build():
    first, decl, wrap, hooks, owner = scan()
    out = ['# Карта кода (создаётся `python3 tools/codemap.py`, руками не править)', '',
           'Модули `v2/js/` в порядке загрузки (index.html). Код, выполняемый при загрузке, может опираться только на модули выше.',
           'Имена с `_` в начале (сохранённая прежняя версия функции) не показаны. Подробности о модулях — `docs/modules.md`.', '',
           '## Цепочки переопределений', '',
           'Функция → где объявлена → какие модули её оборачивают (в порядке загрузки; последний работает снаружи).', '']
    chains = collections.defaultdict(list)
    for m, names in wrap.items():
        for n in names:
            chains[n].append(m)
    for n, ms in sorted(chains.items(), key=lambda x: (-len(x[1]), x[0])):
        out.append(f'- `{n}` — {owner[n]} → {", ".join(ms)}')
    out += ['', '## Модули', '']
    for m in decl:
        out += [f'### {m}.js', '', first[m], '']
        names = [n for n in dict.fromkeys(decl[m]) if not n.startswith('_')]
        if names: out += ['Объявляет: ' + ', '.join(f'`{n}`' for n in names), '']
        if wrap[m]: out += ['Оборачивает: ' + ', '.join(f'`{n}`' for n in wrap[m]), '']
        if hooks[m]: out += ['Подключается к точкам: ' + ', '.join(f'`{n}`' for n in dict.fromkeys(hooks[m])), '']
    return '\n'.join(out).rstrip() + '\n'


if __name__ == '__main__':
    text = build()
    target = ROOT / 'docs' / 'codemap.md'
    if '--check' in sys.argv:
        sys.exit(0 if target.exists() and target.read_text(encoding='utf-8') == text else 1)
    target.write_text(text, encoding='utf-8')
    print('written', target.relative_to(ROOT))
