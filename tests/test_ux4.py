# Desktop and mobile observation tasks, task actions in the record card, and time fields.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w, h in ((1180, 820), (1360, 820), (820, 1180), (1000, 700)):
        p = page(b, w, h); click(p, '.pc-rail [data-scr=now]')
        assert p.locator('.bl-task [data-score]').first.is_visible()
        assert p.locator('.bl-task .bl-score').count() == 0
    # 2) time fields: no clear cross; 3) observation «⋯» → edit
    p = page(b, 390, 844); click(p, '[data-wmenu]'); assert p.locator('[data-editwatch]').count() == 1
    click(p, '[data-editwatch]'); assert p.evaluate("!!(st.add && st.add.edit && st.add.kind === 'watch')"), p.evaluate("st.add && st.add.kind")
    click(p, '[data-fv=freq][data-i="0"]'); assert p.locator('.tmi .clrx:visible').count() == 0
    # 4) task buttons in the record card
    click(p, '.bl-x[data-close=add]') if p.locator('.bl-x[data-close=add]').count() else None
    p.evaluate("st.add = null; st.cf = ''; render()")
    wid = p.evaluate("taskCards().find(x => x.watch && x.act === 'score').watch.id")
    p.evaluate("id => go({scr: 'rcard', rec: id})", wid); p.wait_for_timeout(250)
    assert p.locator('.rcact [data-score]').count() == 1
    shot(p, 'ux4_rcard_before')
    n = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'score').length")
    click(p, '.rcact [data-score]')
    p.select_option('[data-scale]', 'general')
    click(p, '[data-sc-answer][data-index="1"]')
    click(p, '[data-save]', t=500)
    assert p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'score').length") == n + 1
    shot(p, 'ux4_rcard_score')
    rid = p.evaluate("taskCards().find(x => x.rx).rx.id")
    p.evaluate("id => go({scr: 'rcard', rec: id})", rid); p.wait_for_timeout(250)
    assert p.locator('.rcact [data-dose], .rcact .slotw, .rcact [data-tmenu]').count() >= 1
    # 5) one optional time for every other frequency (observation «once a day», treatment «1× a day»)
    p = page(b, 390, 844)
    p.evaluate("go({scr: 'card', ani: D.an.find(a => a.status !== 'out' && !a.grp).id})"); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kind=watch]'); click(p, '[data-fv=freq][data-i="3"]')
    assert p.locator('.tmrow.one input[type=time]').count() == 1
    p.select_option('[data-scale]', 'stool')
    shot(p, 'ux4_one_time')
    p.fill('[data-in="fv.tm0"]', '07:30'); click(p, '[data-save]', t=600)
    p.wait_for_function("__mock.db.records.some(r => (r.f || {}).k === 'watch' && (r.f.times || []).join() === '07:30')")
    wid = p.evaluate("__mock.db.records.find(r => (r.f || {}).k === 'watch' && (r.f.times || []).join() === '07:30').id")
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(250)
    assert p.evaluate("id => taskCards().find(x => x.watch && x.watch.id === id).meta.includes('07:30')", wid)
    p.evaluate("go({scr: 'card', ani: D.an.find(a => a.status !== 'out' && !a.grp).id})"); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kind=tstart]')
    assert p.locator('.tmrow.one input[type=time]').count() == 1, 'treatment 1x a day: one time field'
    p.fill('#medin', 'One time'); click(p, '[data-save]', t=600)
    p.wait_for_function("__mock.db.records.some(r => r.type === 'tstart' && r.f.drug === 'One time' && !r.f.times)")
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('ux4 passed: observation actions on computer / tablet, time fields, edit observation, task buttons in the record card, one optional time.')
