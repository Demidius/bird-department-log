# charts.js: a card chart shows the last month; «Rozwiń» opens a full sheet with the range (chips / own dates),
# tiles, a bigger chart with a tooltip, settings (unit, scale from zero, average line), every reading of the range in a table.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
ADD = """((name, rows) => { const a = __mock.db.collection.find(x => x.name === name), me = __mock.users[0].id;
  for (const [days, w, wu] of rows) __mock.db.records.push({id: crypto.randomUUID(), type: 'obs', bird: a.name, species_id: a.species_id, f: {k: 'weigh', w: String(w), wu}, note: '', event_at: new Date(Date.now() - days * 864e5).toISOString(), created_by: me, created_at: new Date().toISOString()});
  return LOAD.records().then(render); })"""
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        name = p.evaluate("D.an.filter(a => a.status === 'active' && !a.grp)[0].name")
        rows = [[200, 120, 'g'], [120, 130, 'g'], [60, 140, 'g'], [40, 145, 'g'], [25, 150, 'g'], [10, 155, 'g'], [2, 158, 'g']]
        p.evaluate(ADD + "(%r, %r)" % (name, rows))
        p.evaluate("n => go({scr: 'card', ani: D.an.find(a => a.name === n).id})", name); p.wait_for_timeout(300)
        if p.locator('.wcbox').count() == 0: p.locator('[data-wcfold]').click(); p.wait_for_timeout(200)
        assert p.locator('.wcsvg .wcd').count() == 3, p.locator('.wcsvg .wcd').count()   # the last 30 days: 25, 10, 2
        assert 'ostatnie 30 dni' in p.locator('.wcsvg').text_content() and p.locator('.wcrow').count() == 3
        assert 'Wszystkie ważenia: 7' in p.inner_text('.chall')
        p.locator('.wcbox').scroll_into_view_if_needed(); shot(p, f'charts-card-{w}')
        click(p, '.wcbox [data-chopen]')
        assert p.locator('.chsheet').count() == 1 and p.locator('[data-chper="30"][aria-pressed=true]').count() == 1
        assert p.locator('.chsheet .chd').count() == 3 and p.locator('.chrow').count() == 3
        assert 'Ważenia: 3 z 7' in p.inner_text('.chsheet'), p.inner_text('.chsheet')[:400]
        click(p, '[data-chper="0"]'); assert p.locator('.chrow').count() == 7 and p.locator('.chsheet .chd').count() == 7
        assert '+38 g' in p.inner_text('.chtiles'), p.inner_text('.chtiles')
        click(p, '[data-chper="90"]'); assert p.locator('.chrow').count() == 5
        # own dates: from 130 days ago to 50 days ago -> 120 and 60 days
        p.fill('[data-chd=from]', p.evaluate("ymd(today0() - 130 * DAY)")); p.dispatch_event('[data-chd=from]', 'change'); p.wait_for_timeout(200)
        p.fill('[data-chd=to]', p.evaluate("ymd(today0() - 50 * DAY)")); p.dispatch_event('[data-chd=to]', 'change'); p.wait_for_timeout(200)
        assert p.evaluate("st.chart.per") == 'c' and p.locator('[data-chper][aria-pressed=true]').count() == 0
        assert p.locator('.chrow').count() == 2, p.locator('.chrow').count()
        # settings: kg, average line, from zero; kept for the next opening
        click(p, '[data-chper="0"]'); click(p, '[data-chopt=unit][data-v=kg]'); assert '0,16 kg' in p.inner_text('.chtiles'), p.inner_text('.chtiles')
        click(p, '[data-chopt=avg]'); assert p.locator('.chavg').count() == 1
        click(p, '[data-chopt=zero]'); assert '0 kg' in p.locator('.chsvg').text_content()
        # tooltip
        bx = p.locator('.chsvg').bounding_box(); p.mouse.move(bx['x'] + bx['width'] - 20, bx['y'] + bx['height'] / 2); p.wait_for_timeout(100)
        assert p.locator('.chtip').is_visible() and 'kg' in p.inner_text('.chtip')
        p.locator('.chsheet .shbody').evaluate("e => e.scrollTop = 0"); shot(p, f'charts-sheet-{w}'); assert not overflow(p), overflow(p)
        click(p, '.chfoot [data-chclose]'); assert p.locator('.chsheet').count() == 0
        click(p, '.wcbox .chall'); assert p.locator('[data-chopt=unit][data-v=kg][aria-pressed=true]').count() == 1 and p.locator('[data-chper="30"][aria-pressed=true]').count() == 1
        click(p, '[data-chopt=unit][data-v=auto]'); click(p, '[data-chopt=avg]'); click(p, '[data-chopt=zero]')
        # a row opens the record and closes the sheet
        p.locator('.chrow').first.click(); p.wait_for_timeout(300)
        assert p.evaluate("!!st.rec && !st.chart"), 'record did not open'
        p.evaluate("history.back()"); p.wait_for_timeout(300)
        # temperature on a place card
        pl = p.evaluate("""(() => { const pl = D.pl.find(x => x.kind !== 'building'), me = __mock.users[0].id;
          for (const [d, t] of [[50, 18], [20, 21.5], [5, 22], [1, 23]]) __mock.db.records.push({id: crypto.randomUUID(), type: 'obs', bird: '', species_id: null, f: {k: 'temp', t, place: pl.name}, note: '', event_at: new Date(Date.now() - d * 864e5).toISOString(), created_by: me, created_at: new Date().toISOString()});
          return LOAD.records().then(() => pl.id); })()""")
        p.evaluate("id => { st.tOpen = true; go({scr: 'pcard', plc: id}); }", pl); p.wait_for_timeout(400)
        assert p.locator('.tsegl [data-chopen]').count() == 1 and p.locator('[data-tper]').count() == 0
        assert 'Wszystkie pomiary: 4' in p.inner_text('.tbox .chall') and p.locator('.trow2').count() == 3
        click(p, '.tsegl [data-chopen]'); assert p.locator('.chrow').count() == 3; click(p, '[data-chper="0"]'); assert p.locator('.chrow').count() == 4
        assert p.locator('[data-chopt=unit]').count() == 0 and 'Średnio' in p.inner_text('.chtiles')
        shot(p, f'charts-temp-{w}'); assert not overflow(p), overflow(p)
        p.keyboard.press('Escape'); p.wait_for_timeout(200); assert p.locator('.chsheet').count() == 0
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK charts')
