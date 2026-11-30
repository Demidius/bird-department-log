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
    print("edit place → drop-down:", p.locator('.dd[data-dd="e:encl"] .dd-btn').count(), "| chips hidden:", p.evaluate("document.querySelector('.dd[data-dd=\"e:encl\"] + .bl-chips').hidden"), "| shows:", p.locator('.dd[data-dd="e:encl"] .dd-btn span').inner_text())
    shot(p, 'dd_closed'); click(p, '.dd[data-dd="e:encl"] .dd-btn', t=200)
    p.locator('[data-ddq]').fill('wol 5'); p.wait_for_timeout(100); shot(p, 'dd_search')
    vis = p.evaluate("[...document.querySelectorAll('.dd-list > button')].filter(b => !b.hidden).map(b => b.textContent.trim())")
    print("search 'wol 5':", vis)
    p.locator('.dd-list > button:not([hidden])').first.click(); p.wait_for_timeout(200)
    print("chosen:", p.evaluate("st.ed.v.encl"), "| closed:", p.locator('.dd.open').count(), "| shows:", p.locator('.dd[data-dd="e:encl"] .dd-btn span').inner_text())
    p.evaluate("st.ed = null; render()")
    # arrival «Where to»
    click(p, "[data-scr=more]"); click(p, "[data-scr=animals]"); click(p, "[data-arrive]")
    print("arrival where-to drop-down:", p.locator('.dd[data-dd="f:to"]').count())
    click(p, '.dd[data-dd="f:to"] .dd-btn', t=200); p.locator('[data-ddq]').fill('xyz'); p.wait_for_timeout(100)
    print("nothing found shown:", p.locator('.dd-none:not([hidden])').count())
    p.locator('[data-ddq]').fill(''); p.locator('.dd-list > button').nth(2).click(); p.wait_for_timeout(200)
    print("arrival chosen:", p.evaluate("F().fv.to"))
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
