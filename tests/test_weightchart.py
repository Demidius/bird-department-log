# weightchart.js: «Wykres masy» fold on the animal card before the photos — folded line shows the trend per day, open: chart + last weighings.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
ADD = """((name, rows) => { const a = __mock.db.collection.find(x => x.name === name), me = __mock.users[0].id;
  for (const [days, w, wu] of rows) __mock.db.records.push({id: crypto.randomUUID(), type: 'obs', bird: a.name, species_id: a.species_id, f: {k: 'weigh', w: String(w), wu}, note: '', event_at: new Date(Date.now() - days * 864e5).toISOString(), created_by: me, created_at: new Date().toISOString()});
  return LOAD.records().then(render); })"""
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        names = p.evaluate("D.an.filter(a => a.status === 'active' && !a.grp).slice(0, 3).map(a => a.name)")
        # 1: grams, 4 weighings, last two 5 days apart, +60 g -> +12 g/dzień;  2: one weighing in kg;  3: none
        p.evaluate(ADD + "(arguments[0], arguments[1])".replace("arguments[0], arguments[1]", "%r, %r" % (names[0], [[30, 300, 'g'], [20, '0,32', 'kg'], [10, 344, 'g'], [5, 404, 'g']])))
        p.evaluate(ADD + "(%r, %r)" % (names[1], [[3, '2,5', 'kg']]))
        go = lambda n: (p.evaluate("n => go({scr: 'card', ani: D.an.find(a => a.name === n).id})", n), p.wait_for_timeout(300))
        go(names[2]); assert p.locator('[data-wcfold]').count() == 0 and p.locator('.wcnone .wcsum').inner_text() == 'brak ważeń', p.locator('.wcnone').inner_text()
        assert p.locator('.wcnone [data-wg-new]').count() == 1
        p.locator('.wcnone .wcsum').click(); p.wait_for_timeout(200); assert p.locator('.wcbox').count() == 0
        p.locator('.wcnone').scroll_into_view_if_needed(); shot(p, f'weightchart-none-{w}')
        go(names[1]); assert p.locator('.wcsum').inner_text() == '2,5 kg', p.locator('.wcsum').inner_text()
        go(names[0])
        assert p.locator('[data-wcfold]').count() == 1 and p.locator('.wcsum').inner_text() == '+12 g/dzień', p.locator('.wcsum').inner_text()
        assert p.locator('.wcbox').count() == 0
        # right place: after «W tej samej wolierze» (if any) and before the photos
        order = p.evaluate("[...document.querySelectorAll('.cardscr .sec')].map(s => s.textContent.trim().slice(0, 14))")
        i = [k for k, s in enumerate(order) if s.startswith('Wykres masy')][0]
        assert order[i + 1].startswith('Zdjęcia'), order
        p.locator('[data-wcfold]').click(); p.wait_for_timeout(250)
        assert p.locator('.wcbox .wcsvg').count() == 1 and p.locator('.wcsvg .wcd').count() == 3 and p.locator('.wcrow').count() == 3  # the last 30 days (charts.js); the weighing 30 days ago is in the sheet
        assert p.locator('.wcrow').first.inner_text().replace('\n', ' ').split()[-3:] == ['404', 'g', '+60'] or '+60' in p.locator('.wcrow').first.inner_text(), p.locator('.wcrow').first.inner_text()
        assert '320 g' in p.locator('.wcrows').inner_text()  # kg converted
        p.locator('.wcbox').scroll_into_view_if_needed(); shot(p, f'weightchart-{w}')
        # the open state is kept for other cards; a row opens its record
        go(names[1]); assert p.locator('.wcbox').count() == 1
        go(names[0]); p.locator('.wcrow').first.click(); p.wait_for_timeout(300)
        assert p.evaluate("!!st.rec"), 'record did not open'
        p.evaluate("history.back()"); p.wait_for_timeout(300)
        go(names[0]); p.locator('[data-wcfold]').click(); p.wait_for_timeout(200); assert p.locator('.wcbox').count() == 0
        p.evaluate("document.documentElement.dataset.theme = 'dark'; render()"); p.locator('[data-wcfold]').click(); p.wait_for_timeout(200)
        p.locator('.wcbox').scroll_into_view_if_needed(); shot(p, f'weightchart-dark-{w}')
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('weightchart passed: trend +12 g/dzień, single weight, «brak ważeń» line that does not open, place before photos, chart and rows, kg→g, state kept, row opens record.')
