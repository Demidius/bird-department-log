# planfeed.js: «Karmienie» as a regular procedure — e.g. a snake fed every 3 weeks: the choice in the plan form, the task in «Now»,
# «Done» writes a 'fed' record to the animal card, the journal shows «Karmienie». Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    a1 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id")
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kind=plan]')
    assert p.locator('[data-fv=pk][data-i="3"]').inner_text().strip() == 'Karmienie'
    assert [x.strip() for x in p.locator('[data-fv=pk]').all_inner_texts()] == ['Kąpiel', 'Ważenie', 'Karmienie', 'Wypróżnienie', 'Inny zabieg']
    click(p, '[data-fv=pk][data-i="3"]'); click(p, '[data-fv=pm][data-i="4"]')
    p.fill('[data-in="fv.n"]', '3'); click(p, '[data-fv=unit][data-i="0"]')
    shot(p, 'planfeed_form')
    click(p, '[data-save]', t=700)
    plan = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'plan').pop()")
    assert plan['f']['pk'] == 3 and plan['f']['n'] == 3 and plan['f']['unit'] == 0, plan['f']
    assert p.evaluate("id => recTitle(D.rec.find(r => r.id === id))", plan['id']).startswith('Zadanie okresowe: Karmienie · co 3 tyg.')
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
    t = p.evaluate("taskCards().find(x => x.plan && x.plan.f.pk === 3)")
    assert t and t['who'] == 'Karmienie' and t['i'] == 'bowl', t and [t['who'], t['i']]
    k = plan['id'] + '|' + t['occ']['key']
    p.evaluate("id => go({scr: 'rcard', rec: id})", plan['id']); p.wait_for_timeout(250)
    click(p, f'[data-pldo="{k}|{a1}"]', t=500)
    assert p.evaluate("st.add && st.add.kind") == 'fed'  # «Done» opens the feeding page (fedform.js)
    click(p, '[data-fv=ate][data-i="4"]'); click(p, '.shfoot [data-save], [data-save]', t=700)
    fed = p.evaluate("id => __mock.db.records.filter(r => (r.f || {}).plan === id).map(r => [r.f.k, r.bird])", plan['id'])
    assert len(fed) == 1 and fed[0][0] == 'fed', fed
    assert p.evaluate("id => recsOf(anById(id)).some(r => r.k === 'fed' && recTitle(r).startsWith('Karmienie'))", a1)
    shot(p, 'planfeed_done')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('plan feeding passed: choice, every 3 weeks, task in Now, fed record in the card.')
