# fedform.js: the feeding page. A feeding plan keeps the default food (typed or from the list, size, quantity, state, supplements,
# how given); «Done» opens the page pre-filled; «how much eaten» is required, a reason appears below 100 %; the record keeps
# everything; the animal card shows «Last feeding»; «Karmienie» is also in «What» → Care. Reuses test_newui.py helpers.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    a1 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp && !recsOf(a).some(r => r.k === 'fed')).id")
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(200)
    assert p.locator('.fdlast').count() == 0
    # the plan with the default food
    click(p, '[data-add=an]'); click(p, '[data-kind=plan]'); click(p, '[data-fv=pk][data-i="3"]')
    assert p.locator('.fdplan .fdfood').count() == 1
    assert p.locator('[data-fv=fsize]').count() == 0 and p.locator('[data-fv=fstate]').count() == 0  # no food → no size, no state
    assert [x.get_attribute('data-fqu') for x in p.locator('[data-fqu]').all()] == ['g', 'kg', 'szt'] and p.locator('[data-fqu=g]').get_attribute('aria-pressed') == 'true'
    assert p.locator('[data-fv=fsup]').count() == 3 and p.locator('[data-fv=fhow]').count() == 4  # always
    p.evaluate("document.querySelector('.fdfood [data-s=\"Owoce\"]').click()"); p.wait_for_timeout(150)
    assert p.locator('[data-fv=fsize]').count() == 0 and p.locator('[data-fv=fstate]').count() == 0  # fruit → no size, no state
    p.evaluate("document.querySelector('.fdfood [data-s=\"Świerszcze\"]').click()"); p.wait_for_timeout(150)
    assert [x.strip() for x in p.locator('[data-fv=fsize]').all_inner_texts()] == ['Małe', 'Średnie', 'Duże']
    p.evaluate("document.querySelector('.fdfood [data-s=\"Mysz\"]').click()"); p.wait_for_timeout(150)
    assert [x.strip() for x in p.locator('[data-fv=fsize]').all_inner_texts()] == ['Osesek', 'Podrostek', 'Skoczek', 'Dorosły']
    assert p.locator('.fdplan [data-in="fv.food"]').count() == 0  # the field opens only with «Inny…»
    click(p, '[data-fv=fsize][data-i="2"]'); click(p, '[data-fqu=szt]'); p.fill('[data-in="fv.fqty"]', '2')
    click(p, '[data-fv=fstate][data-i="1"]'); click(p, '[data-fv=fsup][data-i="1"]'); click(p, '[data-fv=fhow][data-i="0"]')
    click(p, '[data-fv=pm][data-i="4"]'); p.fill('[data-in="fv.n"]', '2'); click(p, '[data-fv=unit][data-i="0"]')
    shot(p, 'fed_plan_form')
    click(p, '[data-save]', t=700)
    plan = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'plan').pop()")
    assert {k: plan['f'].get(k) for k in ['food', 'fsize', 'fqty', 'fstate', 'fsup', 'fhow']} == {'food': 'Mysz', 'fsize': 2, 'fqty': 2, 'fstate': 1, 'fsup': [1], 'fhow': 0}, plan['f']
    # «Done» → the page, pre-filled from the plan
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
    t = p.evaluate("taskCards().find(x => x.plan && x.plan.f.pk === 3)"); k = plan['id'] + '|' + t['occ']['key']
    p.evaluate("id => go({scr: 'rcard', rec: id})", plan['id']); p.wait_for_timeout(250)
    assert 'Mysz' in p.locator('.scroll').inner_text()
    click(p, f'[data-pldo="{k}|{a1}"]', t=500)
    assert p.evaluate("st.add.kind") == 'fed' and p.evaluate("[st.add.fv.food, st.add.fv.fqty, st.add.fv.plan]") == ['Mysz', 2, plan['id']]
    click(p, '.shfoot [data-save], [data-save]', t=400)
    assert 'zjadł' in p.evaluate("st.add.err"), p.evaluate("st.add.err")
    assert p.locator('[data-fv=frej]').count() == 0
    click(p, '[data-fv=ate][data-i="2"]'); assert p.locator('[data-fv=frej]').count() == 5
    click(p, '[data-fv=frej][data-i="1"]'); click(p, '[data-fv=fact][data-i="2"]'); click(p, '[data-fv=fcond][data-i="0"]')
    p.fill('textarea[data-in=note]', 'Zjadł jedną, drugą zostawił')
    p.fill('[data-in="fv.fqty"]', '1')
    shot(p, 'fed_page')
    click(p, '.shfoot [data-save], [data-save]', t=700)
    r = p.evaluate("id => __mock.db.records.filter(r => (r.f || {}).plan === id && r.f.k === 'fed').pop()", plan['id'])
    f = r['f']
    assert (f['ate'], f['frej'], f['fact'], f['fcond'], f['food'], f['fqty'], f['fsup'], f['occ']) == (2, 1, 2, 0, 'Mysz', 1, [1], t['occ']['key']), f
    assert r['note'] == 'Zjadł jedną, drugą zostawił'
    title = p.evaluate("id => recTitle(D.rec.find(r => r.id === id))", r['id'])
    assert title == 'Karmienie: Mysz ×1 · zjadł 50%', title
    det = dict(p.evaluate("id => recDetails(D.rec.find(r => r.id === id))", r['id']))
    assert det['Ile zjadł'] == '50%' and det['Możliwa przyczyna'] == 'Przed linieniem' and det['Pokarm'].startswith('Mysz · Skoczek')
    # the task counts it done
    assert p.evaluate("id => !taskCards().some(x => x.plan && x.plan.id === id && (x.left || []).some(a => a.id === '" + a1 + "'))", plan['id'])
    # the card: last feeding
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(250)
    last = p.locator('.fdlast'); assert last.count() == 1 and 'Ostatnie karmienie · dziś' in last.inner_text() and '50%' in last.inner_text()
    shot(p, 'fed_card')
    last.click(); p.wait_for_timeout(250); assert p.evaluate("st.scr") == 'rcard'
    # in Russian the food from the list is translated
    p.evaluate("lang = 'ru'; render()"); assert 'Мышь' in p.evaluate("id => recTitle(D.rec.find(r => r.id === id))", r['id']); p.evaluate("lang = 'pl'; render()")
    # standalone feeding from «What», typed food, 100 % → no reason
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); assert p.evaluate("document.querySelector('template.kwall').content.querySelectorAll('[data-kind=fed]').length") == 1; click(p, '[data-kind=fed]')
    p.evaluate("document.querySelector('.fdfood [data-s=\"__other\"]').click()"); p.wait_for_timeout(150)
    p.fill('[data-in="fv.food"]', 'Larwy pszczele'); p.locator('[data-in="fv.food"]').blur(); p.wait_for_timeout(150)
    assert [x.strip() for x in p.locator('[data-fv=fsize]').all_inner_texts()] == ['Małe', 'Średnie', 'Duże']
    assert p.locator('[data-fv=fstate]').count() == 3  # typed food: state shown
    p.fill('[data-in="fv.fqty"]', '15'); click(p, '[data-fv=ate][data-i="4"]'); shot(p, 'fed_other')  # grams by default
    # «when it was fed» at the top: a date and time field
    assert p.locator('.formbody .bl-field').first.inner_text().startswith('KIEDY') or 'Kiedy karmiono' in p.locator('.formbody').inner_text()
    assert p.locator('[data-showat]').count() == 0 and p.locator('input.fdat').count() == 1
    assert p.locator('[data-fdat]').count() == 0  # only the date and time field
    p.fill('input.fdat', p.evaluate("localDT(Date.now() - 4 * 864e5).slice(0, 11) + '18:30'")); shot(p, 'fed_when')
    click(p, '.shfoot [data-save], [data-save]', t=700)
    r2 = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'fed').pop()")
    assert abs(p.evaluate("ms => Date.now() - ms", p.evaluate("id => new Date(__mock.db.records.find(r => r.id === id).event_at).getTime()", r2['id'])) - 4 * 864e5) < 864e5 and p.evaluate("id => new Date(__mock.db.records.find(r => r.id === id).event_at).getHours()", r2['id']) == 18
    assert r2['f']['food'] == 'Larwy pszczele' and r2['f']['ate'] == 4 and 'plan' not in r2['f'] and (r2['f']['fqty'], r2['f']['fqu']) == (15, 'g'), r2['f']
    assert p.evaluate("id => recTitle(D.rec.find(r => r.id === id))", r2['id']) == 'Karmienie: Larwy pszczele 15 g · zjadł 100%'
    click(p, '[data-add=an]'); click(p, '[data-kind=fed]')
    assert p.locator('.fdfood [data-s="Larwy pszczele"]').count() == 1  # foods used before are in the list
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('feeding page passed: plan defaults, required eaten %, reason, record fields, title, card last feeding, standalone, typed food.')
