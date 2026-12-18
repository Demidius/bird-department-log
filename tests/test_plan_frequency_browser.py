# End-to-end check of several completions per week and edit persistence.
import pathlib, datetime
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(browser)
    aid = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id")
    p.evaluate("id => go({scr: 'card', ani: id})", aid)
    click(p, '[data-add=an]'); click(p, '[data-plg=health]')
    click(p, '[data-fv=pk][data-i="0"]')
    if p.locator('.dd-btn').count(): p.locator('.dd-btn').last.click()
    click(p, '[data-fv=pm][data-i="4"]')
    if not p.locator('[data-fv=freqmode][data-i="1"]').is_visible(): p.locator('.dd-btn').last.click()
    click(p, '[data-fv=freqmode][data-i="1"]')
    p.fill('[data-in="fv.times_per"]', '2'); click(p, '[data-fv=unit][data-i="0"]')
    click(p, '[data-save]', t=600)
    plan = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'plan').pop()")
    assert plan['f']['freqmode'] == 1 and plan['f']['times_per'] == 2
    p.evaluate("id => go({scr:'rcard',rec:id})", plan['id'])
    occ = p.evaluate("id => { const p = D.rec.find(r => r.id === id); return plOccs(p, today0()).pop().key; }", plan['id'])
    selector = f'[data-pldo="{plan["id"]}|{occ}|{aid}"]'
    click(p, selector, t=500)
    assert p.locator('.plrc .plrow:not(.done) .plv').inner_text() == '1/2'
    click(p, selector, t=500)
    assert p.locator('.plrc .plrow.done').count() == 1
    p.locator('.plrc .plrow.done [data-undorec]').click(); p.wait_for_timeout(500)
    assert p.locator('.plrc .plrow:not(.done) .plv').inner_text() == '1/2'
    browser.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Repeated weekly plan UI: OK')
