# select.js: long single-choice chip lists become a drop-down with word search (animal edit «Place», arrival «Where to»),
# move form «Where to» as the enclosure tree (folded, open levels, search with path, «N animals (species…)»). Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    p.evaluate("(() => { const az = {id: crypto.randomUUID(), name: 'Azyl', department:'ptaszarnia', kind: 'building', active: true, names: [], locked: [], parent_id: null}; D.pl.push(az); __mock.db.enclosures.push(Object.assign({}, az)); for (let i = 1; i <= 14; i++) { const r = {id: crypto.randomUUID(), name: `Woliera ${i} (Azyl)`, department:'ptaszarnia', kind: 'aviary', active: true, names: [], locked: [], parent_id: az.id}; D.pl.push(r); __mock.db.enclosures.push(Object.assign({}, r)); } render(); })()")
    print("places:", p.evaluate("D.pl.length"))
    a = p.evaluate("D.an.find(x => !x.grp).id")
    p.evaluate(f"go({{scr: 'card', ani: '{a}'}})"); p.wait_for_timeout(200); click(p, '.topbar [data-edform=an]', t=300)
    # animal «Place»: a closed drop-down with the folded enclosure tree, no chips
    btn = '.bl-field [data-ppopen="an-encl"]'
    print("edit place → tree drop-down:", p.locator(btn).count(), "| shows:", p.locator(btn).inner_text())
    assert p.locator(btn).count() == 1 and p.locator('[data-eset=encl].bl-chip').count() == 0 and p.locator('.pltree').count() == 0
    shot(p, 'dd_closed'); click(p, btn, t=200)
    assert p.locator('.pltree [data-ppfold]').count() >= 1
    p.locator('[data-ppq]').fill('wol 5'); p.wait_for_timeout(400); shot(p, 'dd_search')
    vis = p.evaluate("[...document.querySelectorAll('.pltree [data-ppick] b')].map(b => b.textContent.trim())")
    print("search 'wol 5':", vis); assert 'Woliera 5 (Azyl)' in vis
    p.locator('.pltree [data-ppick]', has_text='Woliera 5 (Azyl)').click(); p.wait_for_timeout(200)
    print("chosen:", p.evaluate("st.ed.v.encl"), "| closed:", p.locator('.pltree').count() == 0, "| shows:", p.locator(btn).inner_text())
    assert p.evaluate("st.ed.v.encl") == 'Woliera 5 (Azyl)' and p.locator('.pltree').count() == 0 and 'Azyl' in p.locator(btn).inner_text()
    # reopening unfolds the branch of the chosen place
    click(p, btn, t=200); assert p.locator('.pltree .pkrow.sel').count() == 1; click(p, btn, t=200)
    # place «Part of»: same tree with a «top level» choice
    pl = p.evaluate("D.pl.find(x => x.name === 'Woliera 3 (Azyl)').id")
    p.evaluate("st.ed = null; render()"); p.evaluate(f"go({{scr: 'pcard', plc: '{pl}'}})"); p.wait_for_timeout(200); click(p, '.topbar [data-edform=pl]', t=300)
    pb = '[data-ppopen="pl-parent"]'
    assert p.locator(pb).count() == 1 and 'Azyl' in p.locator(pb).inner_text()
    click(p, pb, t=200); click(p, '.pltree [data-ppick][data-s=""]', t=200)
    assert p.evaluate("st.ed.v.parent_id") == '' and p.locator('.pltree').count() == 0
    p.evaluate("st.ed = null; render()")
    # arrival «Where to»
    click(p, "[data-scr=more]"); click(p, "[data-scr=animals]"); click(p, "[data-arrive]")
    print("arrival where-to tree:", p.locator('.arrto').count())
    # the empty field is a normal-height button, not a grey photo tile (class clash with .ph)
    hgt = p.evaluate("document.querySelector('.arrto .dd-btn').getBoundingClientRect().height")
    assert hgt < 70, hgt
    assert p.locator('.pltree').count() == 0
    click(p, '.arrto [data-mvopen]', t=200); p.locator('[data-pkq]').fill('xyz'); p.wait_for_timeout(300)
    print("nothing found shown:", p.locator('.pltree .dd-none').count())
    p.locator('[data-pkq]').fill(''); p.wait_for_timeout(300)
    fold = p.locator('.pltree [data-pkfold]').first
    if fold.count(): fold.click(); p.wait_for_timeout(150)
    click(p, '.pltree [data-mvto]', t=200)
    print("arrival chosen:", p.evaluate("F().fv.to"), "| tree closed:", p.locator('.pltree').count() == 0)
    assert p.evaluate("F().fv.to") and p.locator('.pltree').count() == 0
    # site settings: more buttons than «Most buttons» or a label longer than «Longest button» → drop-down
    p.evaluate("st.add = null; render()")
    a2 = p.evaluate("anActive()[0].id")
    form = f"newAdd({{step:'form', kind:'leave', target:'animal', ani:'{a2}'}}); render()"
    p.evaluate(form); p.wait_for_timeout(150)
    assert p.locator('.dd[data-dd="f:why"]').count() == 0  # 6 reasons, the longest 25 characters
    p.evaluate("LOOK = Object.assign({}, LOOK || {}, {ddMax: 5}); st.add = null; " + form); p.wait_for_timeout(150)
    assert p.locator('.dd[data-dd="f:why"]').count() == 1
    p.evaluate("LOOK = Object.assign({}, LOOK, {ddMax: 8, ddLen: 20}); st.add = null; " + form); p.wait_for_timeout(150)
    assert p.locator('.dd[data-dd="f:why"]').count() == 1
    p.evaluate("LOOK = Object.assign({}, LOOK, {ddLen: 25}); st.add = null; " + form); p.wait_for_timeout(150)
    assert p.locator('.dd[data-dd="f:why"]').count() == 0
    # a multi-choice row stays open while items are picked and shows all of them
    p.evaluate(f"st.add = null; newAdd({{step:'form', kind:'injury', target:'animal', ani:'{a2}'}}); render()"); p.wait_for_timeout(150)
    click(p, '.dd[data-dd="m:what"] .dd-btn', t=150)
    p.locator('.dd[data-dd="m:what"] .dd-list > button').nth(0).click(); p.wait_for_timeout(120)
    p.locator('.dd[data-dd="m:what"] .dd-list > button').nth(2).click(); p.wait_for_timeout(120)
    assert p.locator('.dd[data-dd="m:what"].open').count() == 1 and p.evaluate("st.add.fv.what") == [0, 2]
    assert p.locator('.dd[data-dd]').count() == len(set(p.evaluate("[...document.querySelectorAll('.dd[data-dd]')].map(d => d.dataset.dd)")))
    # the settings window: steppers within their limits
    p.evaluate("st.add = null; go({scr:'more'})"); click(p, '[data-msheet=look]', t=200)
    for _ in range(30): p.locator('[data-lkn=ddMax][data-step="-1"]:not([disabled])').first.click() if p.locator('[data-lkn=ddMax][data-step="-1"]:not([disabled])').count() else None
    assert p.evaluate("st.look.v.ddMax") == 3
    click(p, '[data-looksave]', t=300)
    assert p.evaluate("lookVal().ddMax") == 3 and p.evaluate("__mock.db.app_settings.find(r => r.key === 'look').value.ddMax") == 3
    p.evaluate("LOOK = Object.assign({}, LOOK, {ddMax: 8}); go({scr:'more'})")
    # move form: tree
    p.evaluate("st.add = null; render()"); p.evaluate(f"go({{scr: 'card', ani: '{a}'}})"); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kind=expo]'); click(p, '[data-mvopen]', t=200); shot(p, 'pk_tree')
    print("tree roots (folded):", p.evaluate("[...document.querySelectorAll('.pkt > .trow')].map(r => [r.style.getPropertyValue('--d'), r.querySelector('b').textContent.trim()]).slice(0, 4)"), "| rows:", p.locator('.pkt .trow').count())
    print("info line:", p.evaluate("[...document.querySelectorAll('.pkinfo')].map(x => x.textContent).find(t => t.includes('('))"))
    print("current place disabled:", p.locator('.pkrow.cur button[disabled]').count())
    p.locator('.pkt .trow', has_text='Azyl').first.locator('[data-pkfold]').click(); p.wait_for_timeout(200)
    print("Azyl opened rows:", p.locator('.pkt .trow').count()); shot(p, 'pk_open')
    p.locator('[data-pkq]').fill('woliera 12'); p.wait_for_timeout(400)
    print("search:", p.evaluate("[...document.querySelectorAll('.pkt .trow')].map(r => r.innerText.replace(/\\n/g, ' | '))"), "| focus kept:", p.evaluate("document.activeElement && document.activeElement.matches('[data-pkq]')"))
    shot(p, 'pk_search'); p.locator('.pkt [data-mvto]').first.click(); p.wait_for_timeout(200)
    print("chosen:", p.evaluate("F().mv.to"), "| closed:", p.locator('.pltree').count())
    # short lists stay chips (sex etc.)
    print("small chip rows untouched:", p.evaluate("[...document.querySelectorAll('.bl-chips')].filter(x => !x.hidden && !x.closest('.dd')).length > 0"))
    print("ERRORS:", [e for e in errors if 'fetching the script' not in e])
    b.close()
