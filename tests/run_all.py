#!/usr/bin/env python3
"""Runs every test and prints one line per test; exit code 1 if any fails.
  python3 tests/run_all.py [--jobs 2] [--only word] [--quick]     (--quick: without a browser)
The same command runs on GitHub (.github/workflows/tests.yml)."""
import argparse, concurrent.futures as cf, os, pathlib, subprocess, sys, tempfile, time

HERE = pathlib.Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument('--jobs', type=int, default=min(4, os.cpu_count() or 2)); ap.add_argument('--only', default=''); ap.add_argument('--quick', action='store_true')
a = ap.parse_args()
SHOTS = tempfile.mkdtemp(prefix='shots_')


def is_browser(p): return p.suffix == '.py' and p.name not in ('test_modules.py', 'test_fields.py')


def run(p):
    t = time.time()
    # each test has its own folder for screenshots, so parallel tests cannot mix them
    cmd = ['node', str(p)] if p.suffix != '.py' else [sys.executable, str(p), f'{SHOTS}/{p.stem}']
    for attempt in (1, 2):  # a browser test gets a second try: a slow machine, not a mistake
        try:
            r = subprocess.run(cmd, cwd=HERE.parent, capture_output=True, text=True, timeout=300); ok, log = r.returncode == 0, r.stdout + r.stderr
        except subprocess.TimeoutExpired as e:
            ok, log = False, f'timeout\n{e.stdout or ""}'
        if ok or not is_browser(p): break
    return p.name, ok, attempt, time.time() - t, log


tests = sorted(p for p in HERE.iterdir() if p.suffix == '.mjs' or p.name.startswith('test_') and p.suffix in ('.py', '.js'))
tests = [p for p in tests if a.only in p.name and not (a.quick and is_browser(p))]
bad = []
with cf.ThreadPoolExecutor(a.jobs) as ex:
    for f in cf.as_completed([ex.submit(run, p) for p in tests]):
        name, ok, n, sec, log = f.result()
        print(('ok  ' if ok else 'FAIL'), name, f'{sec:.0f}s', '(second try)' if ok and n > 1 else '', flush=True)
        if not ok: bad.append((name, log))
for name, log in sorted(bad): print(f'\n===== {name}\n' + log[-3000:])
print(f'\n{len(tests) - len(bad)} of {len(tests)} passed'); sys.exit(1 if bad else 0)
