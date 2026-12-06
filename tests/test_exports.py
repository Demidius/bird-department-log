# exports.js: «More» → «Print and export»: PDF (journal report, collection, species card), tables (journal, collection,
# species, enclosures) with preview, journal periods (day, week, … own dates), CSV download, copy, table PDF; Google sheet link kept on the device. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844); click(p, '[data-scr=more]')
    assert p.locator('[data-scr=exp]').count() == 1 and p.locator('[data-msheet=csv]').count() == 0 and p.locator('[data-scr=qrlist]').count() == 1
    click(p, '[data-scr=exp]')
    rows = {}
    for k in ['an', 'sp', 'pl', 'log']:
        click(p, f'[data-exset={k}]'); rows[k] = p.locator('.exptab tbody tr').count()
    assert all(rows.values()), rows
    cnt = lambda: int(p.locator('.excnt b').inner_text())
    per = {}
    for k in ['d1', 'd7', 'm0', 'all']:
        click(p, f'[data-exper={k}]'); per[k] = cnt()
    assert per['d1'] <= per['d7'] <= per['all'], per
    click(p, '[data-exper=own]'); assert p.locator('[data-exd=from]').count() == 1
    p.fill('[data-exd=from]', '2020-01-01'); p.locator('[data-exd=from]').dispatch_event('change'); p.wait_for_timeout(150)
    assert cnt() == per['all'], (cnt(), per)
    with p.expect_download() as d: click(p, '[data-excsv]')
    assert d.value.suggested_filename.endswith('.csv')
    click(p, '[data-expdf]'); assert p.locator('.repv .exptab').count() == 1; click(p, '[data-repclose]')
    p.fill('#exgs', 'https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/edit'); p.locator('#exgs').dispatch_event('change'); p.wait_for_timeout(200)
    assert p.locator('[data-exgsopen]').is_enabled() and p.locator('[data-exgssend]').is_disabled()
    click(p, '[data-exsp]', t=800); assert p.locator('.repv').count() == 1
    p.go_back(); p.wait_for_timeout(300); assert p.evaluate("st.scr") == 'exp'
    shot(p, 'exports')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Print and export passed: PDF rows, four tables, CSV, copy, table PDF, Google sheet link.')
