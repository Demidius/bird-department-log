# Card tags (tags.js): «Więcej → Tagi» create / rename / colour / reorder / delete; the animal card toggles them; the animals list shows and filters them.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    p.evaluate("LOAD.card_tags().then(render)"); p.wait_for_timeout(300)
    click(p, '[data-scr=more]'); assert p.locator('[data-scr=tags]').count() == 1; click(p, '[data-scr=tags]')
    for n in ['Dowód rzeczowy', 'Planowany wywóz', 'Kwarantanna']:
        p.fill('#tgnew', n); click(p, '[data-tgadd]', t=400)
    assert p.locator('.tgname b').all_inner_texts() == ['Dowód rzeczowy', 'Planowany wywóz', 'Kwarantanna']
    p.fill('#tgnew', 'kwarantanna'); click(p, '[data-tgadd]', t=300); assert p.locator('.tgname').count() == 3, 'no duplicates'
    # reorder: «Kwarantanna» up
    t3 = p.evaluate("tagsOfDep('ptaszarnia')[2].id"); click(p, f'[data-tgmv="{t3}"][data-dir="-1"]', t=600)
    assert p.locator('.tgname b').all_inner_texts() == ['Dowód rzeczowy', 'Kwarantanna', 'Planowany wywóz']
    # rename, colour
    t1 = p.evaluate("tagsOfDep('ptaszarnia')[0].id"); click(p, f'[data-tgren="{t1}"]'); p.fill('#tgren', 'Dowód w sprawie'); click(p, f'[data-tgrenok="{t1}"]', t=500)
    assert p.locator('.tgname b').first.inner_text() == 'Dowód w sprawie'
    c0 = p.evaluate("id => tagById(id).color", t1); click(p, f'[data-tgcol="{t1}"]', t=500); assert p.evaluate("id => tagById(id).color", t1) == (c0 + 1) % 8
    shot(p, 'tags_list'); assert not overflow(p), overflow(p)
    # an animal card: one «Tagi» row → the sheet; toggle two, search, create a new one
    a = p.evaluate("(a => ({id: a.id, name: a.name}))(D.an.find(a => a.status !== 'out' && !a.grp))")
    p.evaluate("id => go({scr: 'card', ani: id})", a['id']); p.wait_for_timeout(300)
    assert p.locator('.tagline').count() == 1 and 'Dodaj tagi' in p.inner_text('.tagline')
    click(p, '[data-tagsheet]'); assert p.locator('.tagsheet [data-tagtog]').count() == 3
    t2 = p.evaluate("tagsOfDep('ptaszarnia')[2].id"); click(p, f'[data-tagtog="{t1}"]', t=400); click(p, f'[data-tagtog="{t2}"]', t=400)
    assert p.locator('.tagsheet .tgpick.on').count() == 2, 'the sheet stays open'
    assert sorted(p.evaluate("id => __mock.db.collection.find(a => a.id === id).tags", a['id'])) == sorted([t1, t2])
    p.fill('#tagq', 'plan'); p.wait_for_timeout(100); assert p.locator('.tagsheet [data-tagtog]:visible').count() == 1
    p.fill('#tagq', 'Do adopcji'); p.wait_for_timeout(100); assert p.locator('[data-tgcreate]').is_visible() and 'Do adopcji' in p.inner_text('[data-tgcreate]')
    click(p, '[data-tgcreate]', t=600); assert p.locator('.tagsheet .tgpick.on').count() == 3 and len(p.evaluate("tagsOfDep('ptaszarnia')")) == 4
    shot(p, 'tags_sheet'); assert not overflow(p), overflow(p)
    click(p, f'[data-tagtog="{p.evaluate("tagsOfDep('ptaszarnia')[3].id")}"]', t=400)
    click(p, '.tgfoot [data-tagclose]'); assert p.locator('.tagsheet').count() == 0
    assert p.locator('.tagline .tagc').all_inner_texts() == ['Dowód w sprawie', 'Planowany wywóz']
    shot(p, 'tags_card')
    # the animals list: tags on the row, the filter
    p.evaluate("go({scr: 'animals'})"); p.wait_for_timeout(300)
    assert p.locator(f'[data-ani="{a["id"]}"] .tagc').count() == 2 and p.locator('[data-tagf]').count() == 2
    click(p, f'[data-tagf="{t2}"]'); assert p.locator('.scroll [data-ani]').count() == 1
    click(p, f'[data-tagf="{t2}"]'); assert p.locator('.scroll [data-ani]').count() > 1
    shot(p, 'tags_animals')
    # delete: comes off the card
    click(p, '[data-scr=more]'); click(p, '[data-scr=tags]'); click(p, f'[data-tgdel="{t2}"]'); click(p, '[data-cf=yes]', t=700)
    assert p.locator('.tgname').count() == 3 and p.evaluate("id => __mock.db.collection.find(a => a.id === id).tags", a['id']) == [t1]
    # read-only for a viewer
    p.evaluate("myProfile.role = 'viewer'; render()"); p.wait_for_timeout(200); assert p.locator('#tgnew').count() == 0 and p.locator('[data-tgdel]').count() == 0
    assert not [e for e in errors if 'fetching the script' not in e], errors
    b.close(); print('OK tags')
