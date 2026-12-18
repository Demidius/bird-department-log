# «Co zapisać?» (kindmenu.js): search on top, favourites, four categories → their buttons, a star on every button.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a0 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id"); p.evaluate("id => go({scr: 'card', ani: id})", a0); p.wait_for_timeout(300)
    p.locator('[data-add=an]').click(); p.wait_for_timeout(200)
    assert p.locator('.kwcats .kwcat').count() == 4 and p.locator('[data-kwq]').count() == 1
    assert p.locator('.bl-sheet [data-kind], .bl-sheet [data-plg]').count() == 0, 'level 1: only the categories'
    assert p.locator('.kwfav').count() == 0 and p.locator('.kwtip').count() == 1
    # a category opens its buttons; back returns
    p.locator('[data-kwcat=health]').click(); p.wait_for_timeout(150)
    assert p.locator('.kwopen [data-kind=tstart]').is_visible() and p.locator('.kwcats').count() == 0
    # star → favourites list (above the categories), kept on this device
    p.locator('.kwopen [data-kwstar="k:weigh"]').click(); p.wait_for_timeout(150)
    assert p.locator('.kwopen [data-kwstar="k:weigh"][aria-pressed=true]').count() == 1 and p.evaluate("F().step") == 'what', 'a star must not open the form'
    p.locator('.kwback').click(); p.wait_for_timeout(150)
    assert p.locator('.kwfav [data-kind=weigh]').count() == 1 and p.locator('.kwcats').count() == 1
    assert 'k:weigh' in p.evaluate("store.get('zoo-kfav-' + me)")
    # search: matching buttons from every category instead of the favourites and the categories
    p.fill('[data-kwq]', 'karm'); p.wait_for_timeout(150)
    assert p.locator('.kwmain').is_hidden() and p.locator('.kwres [data-kind]').count() >= 2
    got = p.locator('.kwres [data-kind]').all_inner_texts(); assert 'Karmienie' in got and 'Dodatkowe karmienie' in got, got  # synonyms may add more (e.g. «Dieta»)
    assert p.evaluate("document.activeElement.dataset.kwq") == '1'
    p.fill('[data-kwq]', 'zzzz'); p.wait_for_timeout(100); assert p.locator('.kwnone').is_visible()
    p.fill('[data-kwq]', 'zabieg'); p.wait_for_timeout(100); p.locator('.kwres [data-kind=proc]').click(); p.wait_for_timeout(300)
    assert p.evaluate("F().step") == 'form' and p.evaluate("F().kind") == 'proc'
    # a favourite opens its form; un-starring removes it
    p.evaluate("F().step = 'what'; F().kwq = ''; render()"); p.wait_for_timeout(200)
    p.locator('.kwfav [data-kwstar="k:weigh"]').click(); p.wait_for_timeout(150)
    assert p.locator('.kwfav').count() == 0
    shot(p, 'kindmenu'); assert not overflow(p), overflow(p)
    assert not [e for e in errors if 'fetching the script' not in e], errors
    b.close(); print('OK kind menu')
