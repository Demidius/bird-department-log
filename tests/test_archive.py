from pathlib import Path
exec((Path(__file__).resolve().parent / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    for width in (390, 1400):
        p = page(browser, w=width)
        animal = p.evaluate("D.an[0].id")
        p.evaluate("go({scr:'card', ani:D.an[0].id})")
        assert p.locator('[data-archive-animal]').count() == 0
        p.on('dialog', lambda dialog: (_ for _ in ()).throw(AssertionError('native dialog: ' + dialog.message)))
        yes = lambda: (p.locator('.cfbox [data-cf=yes]').click())
        p.locator('[data-add=an]').click()
        p.locator('.kwcats [data-kwcat=keep]').click()  # «Co zapisać?»: in «Utrzymanie»
        assert p.locator('.tbtn[data-archive-animal]').count() == 1
        if not p.locator('.tbtn[data-archive-animal]').count(): p.locator('.kwcats [data-kwcat=keep]').click()
        p.locator('.tbtn[data-archive-animal]').click()
        yes()
        p.wait_for_function("st.scr === 'archive'")
        assert p.evaluate("D.an[0].status === 'out' && !anActive().some(a => a.id === D.an[0].id)")
        assert p.locator(f'[data-ani="{animal}"]').count() >= 1
        p.locator(f'[data-ani="{animal}"]').first.click()
        p.wait_for_function("st.scr === 'card'")
        assert p.locator('[data-archive-animal]').count() == 0
        assert p.locator('[data-delete-archived]').count() == 1
        assert p.locator('[data-add=an]').count() == 0 and p.locator('.archbar .warnbox').count() == 1
        assert p.evaluate("getComputedStyle(document.querySelector('[data-delete-archived]')).color") != p.evaluate("getComputedStyle(document.querySelector('[data-restore-archived]')).color")
        p.locator('[data-delete-archived]').click(); p.locator('.cfbox [data-cf=no]').click()
        assert p.evaluate("D.an[0].status === 'out' && !st.cf && !st.ask")
        p.evaluate("myProfile.role = 'staff'; render()")
        assert p.locator('[data-delete-archived]').count() == 0
        assert p.locator('[data-restore-archived]').count() == 1
        records_before = p.evaluate('D.rec.length')
        p.locator('[data-restore-archived]').click()
        yes()
        p.wait_for_function("D.an[0].status === 'active'")
        assert p.evaluate("anActive().some(a => a.id === D.an[0].id) && D.rec.length === " + str(records_before))
        assert p.locator('[data-restore-archived]').count() == 0
        p.locator('[data-add=an]').click()
        if not p.locator('.tbtn[data-archive-animal]').count(): p.locator('.kwcats [data-kwcat=keep]').click()
        p.locator('.tbtn[data-archive-animal]').click()
        yes()
        p.wait_for_function("st.scr === 'archive'")
        p.locator(f'[data-ani="{animal}"]').first.click()
        p.evaluate("myProfile.role = 'admin'; render()")
        records_before = p.evaluate('D.rec.length')
        p.locator('[data-delete-archived]').click()
        yes()
        p.wait_for_function("st.scr === 'archive'")
        assert p.locator(f'[data-ani="{animal}"]').count() == 0
        assert p.evaluate('D.rec.length') == records_before
        assert not p.evaluate(f"__mock.db.collection.some(a => a.id === '{animal}')")
        p.evaluate("go({scr:'more'})")
        assert p.locator('[data-scr=archive]').count() >= 1
        assert p.evaluate("(() => { const a = document.querySelector('.mgrp [data-scr=archive]'), d = document.querySelector('.mgrp [data-scr=drugs]'); return a && d && a.previousElementSibling === d && a.parentElement === document.querySelector('.mgrp [data-scr=species]').parentElement; })()")


        p.close()
    browser.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Archive on phone and desktop: OK')
