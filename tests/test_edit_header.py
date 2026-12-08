import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    for width in (320, 390, 1024):
        p = page(browser, w=width)
        p.evaluate("st.plc = D.pl.find(x => x.kind === 'aviary').id; openEd('pl'); render()")
        p.locator('[data-ein="area"]').fill('Test area')
        buttons = p.locator('.edit-actions button')
        assert buttons.all_text_contents() == ['Zapisz', 'Anuluj']
        assert buttons.nth(0).bounding_box()['x'] < buttons.nth(1).bounding_box()['x']
        assert buttons.nth(1).bounding_box()['x'] + buttons.nth(1).bounding_box()['width'] <= width
        buttons.nth(0).click()
        p.wait_for_timeout(300)
        assert p.evaluate("!st.ed && plById(st.plc).area === 'Test area'")
        p.evaluate("openEd('pl'); render()")
        p.locator('[data-ein="area"]').fill('Discard')
        p.locator('.edit-actions [data-close=ed]').click()
        assert p.evaluate("!st.ed && plById(st.plc).area === 'Test area'")
        p.evaluate("openEdit(D.rec.find(r => r.k === 'watch')); render()")
        assert p.locator('.edit-actions [data-save]').is_visible()
        assert p.locator('.edit-body > [data-save]').is_hidden()
        p.locator('.edit-actions [data-close=add]').click()
        p.wait_for_timeout(100)
        assert p.evaluate("!st.add || st.cf === 'add'")
        assert not [e for e in errors if 'fetching the script' not in e], errors
        p.close()
    browser.close()
print('Edit header: save, cancel, layout and record actions passed')
