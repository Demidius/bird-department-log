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
        # Creation through the UI, persistence, the list filter and localized cards.
        for group, latin, names, labels, plurals in (
            ('amphibian', 'Testus amphibian', ['Testowy płaz','Тестовое земноводное','Test amphibian'], ['Płaz','Земноводное','Amphibian'], ['Płazy','Земноводные','Amphibians']),
            ('fish', 'Testus fish', ['Testowa ryba','Тестовая рыба','Test fish'], ['Ryba','Рыба','Fish'], ['Ryby','Рыбы','Fish']),
        ):
            p.evaluate("lang='pl'; st.ed=null; st.spf=''; go({scr:'species'})")
            p.locator('[data-edform="sp"][data-new="1"] >> visible=true').first.click()
            assert p.locator('[data-eset="info.group"]').count() == 6
            picker = p.locator(f'[data-eset="info.group"][data-s="{group}"]')
            assert picker.inner_text() == labels[0]
            picker.click()
            assert picker.get_attribute('aria-pressed') == 'true'
            assert p.locator('[data-ein="info.fledge_days"]').count() == 0
            assert p.locator('[data-ein="info.gest_days"]').count() == 0
            assert p.locator('[data-ein="info.incub_days"]').count() == 1
            if width == 390 and group == 'amphibian':
                shot(p, 'new_species_groups')
            for key, name in zip(('name_pl', 'name_ru', 'name_en', 'latin'), (*names, latin)):
                p.fill(f'[data-ein="{key}"]', name)
            p.locator('[data-edsave] >> visible=true').first.click()
            p.wait_for_function("(latin) => __mock.db.species.some(s=>s.latin===latin)", arg=latin)
            row = p.evaluate("(latin) => __mock.db.species.find(s => s.latin===latin)", latin)
            assert row['info']['group'] == group, row
            for locale, label, plural in zip(('pl','ru','en'), labels, plurals):
                p.evaluate("([l,id]) => {lang=l; st.ed=null; go({scr:'scard',sp:id})}", [locale, row['id']])
                assert p.locator('.grpb').first.inner_text() == label
                p.evaluate("st.spf=''; go({scr:'species'})")
                chip = p.locator(f'[data-spgrp="{group}"] >> visible=true').first
                assert chip.inner_text().startswith(plural)
                chip.click()
                visible = p.locator('.stack [data-sp] >> visible=true')
                assert visible.count() == 1
                assert visible.first.get_attribute('data-sp') == row['id']
        p.close()
    browser.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Reptile, invertebrate, amphibian and fish cards, creation and filters: OK')
