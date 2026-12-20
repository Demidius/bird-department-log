# «Notatka» in every category (notes.js): second button after «Zaplanuj», description required, saved in its category.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a0 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id"); p.evaluate("id => go({scr: 'card', ani: id})", a0); p.wait_for_timeout(300)
    p.locator('[data-add=an]').first.click(); p.wait_for_timeout(200)
    for g, k in (('health', 'hnote'), ('obs', 'onote'), ('breed', 'bnote'), ('keep', 'knote')):
        p.evaluate("F().step = 'what'; F().kwcat = null; F().kwq = ''; render()"); p.wait_for_timeout(100)
        p.locator(f'[data-kwcat={g}]').click(); p.wait_for_timeout(150)
        btns = p.evaluate("[...document.querySelectorAll('.kwopen button')].filter(b => !b.dataset.kwstar && !b.dataset.kwback).filter(b => b.dataset.kind || b.dataset.plg).map(b => b.dataset.kind || 'plan')")
        assert btns[:2] == ['plan', k], (g, btns)
        if g == 'health': shot(p, 'notes-menu')
        p.locator(f'.kwopen [data-kind={k}]').click(); p.wait_for_timeout(200)
        click(p, '[data-save]', t=300); assert 'opis' in p.locator('#ferr').inner_text().lower()
        p.fill('textarea[data-in=note]', f'Notatka {g}'); click(p, '[data-save]', t=500)
        r = p.evaluate("k => D.rec.filter(r => r.k === k).pop()", k)
        assert r and r['note'] == f'Notatka {g}' and p.evaluate("k => kGroup(k)", k) == g, (g, r)
        p.evaluate("id => go({scr: 'card', ani: id})", a0); p.wait_for_timeout(200); p.locator('[data-add=an]').first.click(); p.wait_for_timeout(200)
    p.evaluate("go({scr: 'logs'})"); p.wait_for_timeout(300); assert p.inner_text('#app').count('Notatka') >= 4
    shot(p, 'notes-log')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK notes')
