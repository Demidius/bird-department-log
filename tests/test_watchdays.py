# Observation on chosen weekdays / days of the month (watchdays.js): the chips under «Jak często», required days, due only on those days.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a0 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp && !activeWatches().some(x => key(x.r.bird) === key(a.name))).id")
    p.evaluate("id => { newAdd({step: 'form', kind: 'watch', target: 'animal', ani: id, fv: {why: 0, freq: 3, until: 3}}); render(); }", a0); p.wait_for_timeout(300)
    n = p.locator('[data-fv=freq]').count(); assert n == 8, n
    p.locator('[data-fv=freq]').nth(6).click(); p.wait_for_timeout(150)
    assert p.locator('[data-wwd]').count() == 7
    p.evaluate("F().fv.scales = F().fv.scales || ['general']"); 
    click(p, '[data-save]', t=300); assert 'dni tygodnia' in p.locator('#ferr').inner_text().lower(), p.locator('#ferr').inner_text()
    today = p.evaluate("(new Date().getDay() + 6) % 7"); other = (today + 3) % 7
    click(p, f'[data-wwd="{other}"]'); shot(p, 'watchdays-week')
    click(p, '[data-save]', t=600)
    r = p.evaluate("id => D.rec.filter(r => r.k === 'watch').pop()", a0)
    assert r['f']['freq'] == 6 and r['f']['wd'] == [other], r['f']
    x = p.evaluate("rid => activeWatches().find(x => x.r.id === rid)", r['id']); assert x and x['due'] is False, x
    p.evaluate("rid => { const r = D.rec.find(x => x.id === rid); r.f.wd = [(new Date().getDay() + 6) % 7]; }", r['id'])
    assert p.evaluate("rid => activeWatches().find(x => x.r.id === rid).due", r['id']) is True
    assert p.evaluate("watchDayToday({f: {freq: 7, md: [31]}}, new Date(2027, 1, 28).getTime())") is True
    assert p.evaluate("watchDayToday({f: {freq: 7, md: [31]}}, new Date(2027, 1, 27).getTime())") is False
    assert p.evaluate("rid => watchFreqText(D.rec.find(x => x.id === rid).f)", r['id']).count(',') == 0
    # month days in the watch form
    p.evaluate("id => { newAdd({step: 'form', kind: 'watch', target: 'animal', ani: id, fv: {why: 0, freq: 7, until: 3}}); render(); }", a0); p.wait_for_timeout(300)
    assert p.locator('[data-wmd]').count() == 31; click(p, '[data-wmd="15"]'); shot(p, 'watchdays-month'); assert not overflow(p), overflow(p)
    # «Postaw pod obserwację» in «Uraz / objaw»
    p.evaluate("id => { newAdd({step: 'form', kind: 'injury', target: 'animal', ani: id, fv: {watch: true, wuntil: 1, wfreq: 6}}); render(); }", a0); p.wait_for_timeout(300)
    assert p.locator('[data-wwd]').count() == 7
    click(p, '[data-wwd="0"]'); click(p, '[data-wwd="4"]')
    p.fill('textarea[data-in=note]', 'test'); click(p, '[data-save]', t=600)
    w = p.evaluate("D.rec.filter(r => r.k === 'watch').pop()")
    assert w['f']['freq'] == 6 and w['f']['wd'] == [0, 4], w['f']
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK watchdays')
