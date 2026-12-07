# ux4.js: computer / tablet «Now» — the 1–5 score buttons to the right of the text (2 rows of 3) from a 500px list column. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w, h, side in ((1180, 820, True), (1360, 820, True), (820, 1180, True), (1000, 700, False)):
        p = page(b, w, h); click(p, '.pc-rail [data-scr=now]')
        r = p.evaluate("(() => { const t = document.querySelector('.bl-task:has(.bl-score)'); const s = t.querySelector('.acts').getBoundingClientRect(), x = t.querySelector('.tt').getBoundingClientRect(); return s.left >= x.right - 1; })()")
        assert r == side, (w, r)
    # 2) time fields: no clear cross; 3) observation «⋯» → edit
    p = page(b, 390, 844); click(p, '[data-wmenu]'); assert p.locator('[data-editwatch]').count() == 1
    click(p, '[data-editwatch]'); assert p.evaluate("!!(st.add && st.add.edit && st.add.kind === 'watch')"), p.evaluate("st.add && st.add.kind")
    click(p, '[data-fv=freq][data-i="0"]'); assert p.locator('.tmi .clrx:visible').count() == 0
    # 4) task buttons in the record card
    click(p, '.bl-x[data-close=add]') if p.locator('.bl-x[data-close=add]').count() else None
    p.evaluate("st.add = null; st.cf = ''; render()")
    wid = p.evaluate("taskCards().find(x => x.watch && x.act === 'score').watch.id")
    p.evaluate("id => go({scr: 'rcard', rec: id})", wid); p.wait_for_timeout(250)
    assert p.locator('.rcact [data-score]').count() == 5
    shot(p, 'ux4_rcard_before')
    n = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'score').length")
    click(p, '.rcact [data-score][data-n="4"]', t=500)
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
print('ux4 passed: score buttons to the right of the text on computer / tablet, time fields, edit observation, task buttons in the record card, one optional time.')
