# weigh.js: «Ważenie» is its own kind next to «Zabieg»: one animal (weight required), several (a box each; no weight → no record);
# «Zabieg» has no weight field and no «Ważenie» chip; titles «Ważenie · 1,2 kg». Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    a1 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id")
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kwcat=health]')
    assert p.locator('.kwopen [data-kind=weigh]').count() == 1 and p.locator('.kwopen [data-kind=proc]').count() == 1
    assert p.inner_text('.kwopen [data-kind=proc]').strip() == 'Zabieg', p.inner_text('.kwopen [data-kind=proc]')
    click(p, '.kwopen [data-kind=proc]')
    assert p.locator('[data-in="fv.w"]').count() == 0 and p.locator('[data-fv=kind][data-i="0"]').count() == 0  # no weight in «Zabieg»
    p.evaluate("id => { newAdd({step: 'form', kind: 'weigh', target: 'animal', ani: id, from: 'direct'}); render(); }", a1); p.wait_for_timeout(200); shot(p, 'w1_form')
    click(p, '[data-save]', t=400); assert p.inner_text('#ferr') != ''  # weight required
    p.fill(f'[data-wcell][data-owner="{a1}"]', '1,25'); click(p, '[data-save]', t=600)
    r = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'weigh').pop()")
    assert r and r['f']['w'] == 1.25 and r['f'].get('wu', 'kg') == 'kg', r
    assert p.evaluate("id => recTitle(D.rec.find(r => r.id === id))", r['id']) == 'Ważenie · 1,25 kg'
    # several animals: the one without a weight gets no record
    ids = p.evaluate("D.an.filter(a => a.status !== 'out' && !a.grp).slice(0, 3).map(a => a.id)")
    p.evaluate("ids => { newAdd({step: 'form', kind: 'weigh', target: 'multi', from: 'who'}); st.multi = new Set(ids); render(); }", ids); p.wait_for_timeout(200)
    p.fill(f'[data-wcell][data-owner="{ids[0]}"]', '0,5'); p.fill(f'[data-wcell][data-owner="{ids[1]}"]', '0,6'); click(p, '[data-save]', t=700)
    n = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'weigh').length"); assert n == 3, n
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('weigh passed: own kind, weight required, several animals, no weight → no record, Zabieg without weight.')
