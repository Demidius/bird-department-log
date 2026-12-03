from pathlib import Path
exec((Path(__file__).resolve().parent / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    for width in (390, 1400):
        p = page(browser, w=width)
        p.evaluate("""() => {
          const s = [...D.sp.values()][0], a = D.an[0];
          s.info.group = 'reptile'; st.sp = s.id; st.ani = a.id; a.species_id = s.id;
          go({scr:'scard', sp:s.id});
        }""")
        assert p.locator('.grpb').first.inner_text() == 'Gad'
        p.locator('[data-edform=sp]').first.click()
        assert p.locator('[data-eset="info.group"][data-s="reptile"]').get_attribute('aria-pressed') == 'true'
        assert p.locator('[data-ein="info.fledge_days"]').count() == 0
        p.evaluate("st.ed=null; go({scr:'card',ani:st.ani})")
        p.locator('[data-add=an]').first.click()
        assert p.locator('[data-kind=fledge]').count() == 0
        p.evaluate("st.add=null; const s=spBy(st.sp); s.info.group='invertebrate'; go({scr:'scard',sp:s.id})")
        assert p.locator('.grpb').first.inner_text() == 'Bezkręgowiec'
        p.close()
    browser.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Reptile and invertebrate cards: OK')
