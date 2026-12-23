#!/usr/bin/env python3
"""Fields of a journal entry (records.f / my_notes.f and the form's f.fv): what the code uses against the register docs/fields.md.
  python3 tools/fields.py        lists every problem (exit code 1 if there is one); tests/test_fields.py runs the same check
A name taken by another module is a problem too: this is how a second meaning of an old name is caught."""
import collections, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOC = ROOT / 'docs' / 'fields.md'
NAME = r'([A-Za-z_]\w*)'
USES = [re.compile(p) for p in (
    r'\bfv\.' + NAME, r"\bfv\['" + NAME + r"'\]", r'data-fv="' + NAME + '"',
    r'\b(?:r|x|y|z|rec|src|b|e|it|n|w|p|q|last|old|cur|m|t|o|s|a|d)\.f\??\.' + NAME, r'\(\w+\.f \|\| \{\}\)\.' + NAME,
    r"\[\s*'(?:chips|text|num|staff|seen|toggle|weight|score|partner)', '" + NAME + r"'\s*,\s*L\(")]
SKIP = {'has'}  # Set.has on another variable called fv


def used():
    out = collections.defaultdict(set)
    for f in sorted((ROOT / 'v2' / 'js').glob('*.js')):
        src = f.read_text(encoding='utf-8')
        for p in USES:
            for k in p.findall(src):
                if k not in SKIP: out[k].add(f.stem)
    return out


def register():
    rows = []
    for line in DOC.read_text(encoding='utf-8').split('\n'):
        m = re.match(r'^\| `(\w+)` \|(.*)\|(.*)\|(.*)\|$', line)
        if m: rows.append((m[1], m[2].strip(), m[3].strip(), {x.strip() for x in m[4].split(',') if x.strip()}))
    return rows


def problems():
    rows, use, out = register(), used(), []
    for k, n in collections.Counter(r[0] for r in rows).items():
        if n > 1: out.append(f'{k}: {n} lines in docs/fields.md, one name must have one line')
    reg = {r[0]: r for r in rows}
    for k, mods in sorted(use.items()):
        if k not in reg:
            out.append(f'{k}: used in {", ".join(sorted(mods))}, not in docs/fields.md — add a line')
        elif mods - reg[k][3]:
            out.append(f'{k}: already means «{reg[k][2]}»; {", ".join(sorted(mods - reg[k][3]))} uses it too — '
                       'the same meaning: add the module to the line; another meaning: take a new name')
    for k, r in reg.items():
        if not r[2]: out.append(f'{k}: no meaning in docs/fields.md')
        if k in use and r[3] - use[k]: out.append(f'{k}: {", ".join(sorted(r[3] - use[k]))} no longer uses it — remove the module from the line')
        if k not in use and r[3]: out.append(f'{k}: no module uses it any more — clear the modules (old entries may still have it)')
    return out


if __name__ == '__main__':
    p = problems()
    print('\n'.join(p) or f'OK, {len(register())} fields')
    sys.exit(1 if p else 0)
