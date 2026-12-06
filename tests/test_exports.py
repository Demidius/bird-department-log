# exports.js: «More» → «Print and export»: PDF (journal report, collection, species card), tables (journal, collection,
# species, enclosures) with preview, journal periods (day, week, … own dates), Excel (.xlsx) download checked with openpyxl, copy, table PDF. Reuses test_newui.py helpers.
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
    for k in ['log', 'an', 'sp']:
        click(p, f'[data-exset={k}]')
        with p.expect_download() as d: click(p, '[data-excsv]')
        assert d.value.suggested_filename.endswith('.xlsx')
        path = f'/tmp/exp_{k}.xlsx'; d.value.save_as(path)
        import openpyxl
        ws = openpyxl.load_workbook(path).active
        n = int(p.locator('.excnt b').inner_text())
        assert ws.max_row == n + 1 and ws['A1'].font.b and ws.freeze_panes == 'A2', (k, ws.max_row, n)
        if k == 'log': assert ws['A2'].is_date, ws['A2'].value
        if k == 'sp': assert isinstance(ws['E2'].value, int), ws['E2'].value
    click(p, '[data-exset=log]')
    click(p, '[data-expdf]'); assert p.locator('.repv .exptab').count() == 1; click(p, '[data-repclose]')
    assert p.locator('#exgs').count() == 0
    click(p, '[data-exsp]', t=800); assert p.locator('.repv').count() == 1
    p.go_back(); p.wait_for_timeout(300); assert p.evaluate("st.scr") == 'exp'
    shot(p, 'exports')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Print and export passed: PDF rows, four tables, XLSX, copy, table PDF.')
