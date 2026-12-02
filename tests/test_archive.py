from pathlib import Path
exec((Path(__file__).resolve().parent / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    for width in (390, 1400):
        p = page(browser, w=width)
        animal = p.evaluate("D.an[0].id")
        p.evaluate("go({scr:'card', ani:D.an[0].id})")
        p.on('dialog', lambda dialog: dialog.accept())
        p.locator('[data-add=an]').click()
        assert p.locator('.tbtn[data-archive-animal]').count() == 1
        p.locator('.tbtn[data-archive-animal]').click()
        p.wait_for_function("st.scr === 'archive'")
        assert p.evaluate("D.an[0].status === 'out' && !anActive().some(a => a.id === D.an[0].id)")
        assert p.locator(f'[data-ani="{animal}"]').count() >= 1
        p.locator(f'[data-ani="{animal}"]').first.click()
        p.wait_for_function("st.scr === 'card'")
        assert p.locator('[data-archive-animal]').count() == 0
        p.evaluate("go({scr:'more'})")
        assert p.locator('[data-scr=archive]').count() >= 1
        assert p.evaluate("(() => { const a = document.querySelector('.mgrp [data-scr=archive]'), d = document.querySelector('.mgrp [data-scr=drugs]'); return a && d && a.previousElementSibling === d && a.parentElement === document.querySelector('.mgrp [data-scr=species]').parentElement; })()")

        assert p.evaluate("D.an.find(a => a.id === st.ani).status === 'out'")
        p.close()
    browser.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Archive on phone and desktop: OK')
