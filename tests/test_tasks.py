# «Zaplanuj» (tasks.js): the first button of every category; the category's actions; «Jak często?»; «Kto wykona»;
# in «Teraz»: «Zrobione» opens the planned kind's form and closes the task, «Jutro» moves it; «Próbka do badania» with «Dodaj wynik».
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a = p.evaluate("(a => ({id: a.id, name: a.name}))(D.an.find(a => a.status !== 'out' && !a.grp && isBird(spBy(a.species_id))))")
    p.evaluate("id => go({scr:'card', ani: id})", a['id']); p.wait_for_timeout(300)
    p.locator('[data-add=an]').click(); p.wait_for_timeout(200)
    assert p.locator('.kwtask').count() == 0, 'no separate tile'
    for g in ['health', 'obs', 'breed', 'keep']:
        click(p, f'[data-kwcat={g}]'); first = p.locator('.kwopen .tgrid > *').first
        assert first.get_attribute('data-plg') == g, (g, first.get_attribute('class')); click(p, '.kwback')
    assert p.locator('.kwopen [data-kind=plan]').count() == 0
    # «Zdrowie» → Zaplanuj: its actions, today, me
    click(p, '[data-plg=health]')
    assert p.evaluate("F().kind") == 'plan' and p.evaluate("[F().fv.pm, F().fv.d]") == [0, p.evaluate("ymd(today0() + 12 * 3600e3)")]
    assert p.locator('[data-tkact=proc]').count() == 1 and p.locator('[data-tkact=tdose]').count() == 1 and p.locator('[data-tksample]').count() == 1 and p.locator('[data-fv=pk][data-i="3"]').count() == 0
    assert p.locator('[data-fv=by][aria-pressed=true]').count() == 1, 'who: me by default'
    click(p, '[data-tkact=proc]'); assert p.evaluate("[F().fv.pk, F().fv.act]") == [2, 'proc'] and p.locator('[data-in="fv.pname"]').count() == 0
    click(p, '[data-tkof=reg]'); assert p.evaluate("F().fv.pm") == 2; click(p, '[data-tkof=once]')
    click(p, '[data-save]', t=700)
    r = p.evaluate("(r => ({id: r.id, f: r.f, t: recTitle(r)}))(D.rec.filter(x => x.k === 'plan').sort((a, b) => b.at - a.at)[0])")
    assert r['f']['act'] == 'proc' and r['f']['pname'] == 'Zabieg' and r['f']['by'] and r['t'].startswith('Zaplanowane: Zabieg'), r
    # «Teraz»: who, «Jutro», «Zrobione» → the Zabieg form, the record closes the task
    p.evaluate("go({scr:'now'})"); p.wait_for_timeout(400)
    card = p.locator('.bl-task', has_text='Zabieg').first; assert '→' in card.inner_text(), card.inner_text()
    assert card.locator('[data-plmvt]').count() == 1
    card.locator('[data-pldo]').first.click(); p.wait_for_timeout(300)
    assert p.evaluate("[F().kind, F().fv.plan, F().fv.occ]") == ['proc', r['id'], p.evaluate("ymd(today0() + 12 * 3600e3)")]
    click(p, '[data-fv=kind][data-i="1"]'); click(p, '[data-save]', t=700)
    done = p.evaluate("D.rec.filter(x => x.k === 'proc' && x.f.plan === '%s').length" % r['id']); assert done == 1
    p.evaluate("go({scr:'now'})"); p.wait_for_timeout(300)
    assert p.locator('.bl-task [data-pldo^="%s"]' % r['id']).count() == 0, 'done: no longer to do'
    # another planned action, moved to tomorrow
    p.evaluate("id => go({scr:'card', ani: id})", a['id']); p.wait_for_timeout(200); p.locator('[data-add=an]').click(); p.wait_for_timeout(200)
    click(p, '[data-plg=obs]'); click(p, '[data-tkact=obs]'); click(p, '[data-save]', t=700)
    r2 = p.evaluate("D.rec.filter(x => x.k === 'plan').sort((a, b) => b.at - a.at)[0].id")
    p.evaluate("go({scr:'now'})"); p.wait_for_timeout(300)
    p.locator('[data-plmvt^="%s"]' % r2).first.click(); p.wait_for_timeout(500)
    assert p.evaluate("D.rec.some(x => x.k === 'plan_x' && x.f.plan === '%s' && x.f.act === 'move' && x.f.to === ymd(dPlus(today0(), 1)))" % r2)
    # the sample: material, lab, «Dodaj wynik»
    p.evaluate("id => go({scr:'card', ani: id})", a['id']); p.wait_for_timeout(200); p.locator('[data-add=an]').click(); p.wait_for_timeout(200)
    click(p, '[data-plg=health]'); click(p, '[data-tksample]')
    assert p.locator('[data-fv=smat][aria-pressed=true]').count() == 1 and p.locator('[data-fv=pk][data-i="2"][aria-pressed=true]').count() == 0
    click(p, '[data-fv=smat][data-i="1"]'); p.fill('[data-in="fv.slab"]', 'Vetlab'); click(p, '[data-tkday="1"]')
    click(p, '[data-save]', t=700)
    s = p.evaluate("(r => ({id: r.id, f: r.f, t: recTitle(r)}))(D.rec.filter(x => x.k === 'plan').sort((a, b) => b.at - a.at)[0])")
    assert s['f']['sample'] == {'mat': [0, 1], 'lab': 'Vetlab'} and 'Kał, Krew → Vetlab' in s['t'], s
    p.evaluate("id => go({scr:'rcard', rec:id})", s['id']); p.wait_for_timeout(300)
    click(p, '[data-tkres]'); assert p.evaluate("[F().kind, F().fv.kind[0]]") == ['proc', 'Wynik badania: kał, krew']
    p.locator('.bl-sheet textarea').first.fill('Bez pasożytów'); click(p, '[data-save]', t=700)
    p.evaluate("id => go({scr:'rcard', rec:id})", s['id']); p.wait_for_timeout(300); assert 'Bez pasożytów' in p.inner_text('.tkres')
    click(p, '[data-editrec]'); assert p.locator('[data-tksample][aria-pressed=true]').count() == 1
    shot(p, 'tasks'); assert not overflow(p), overflow(p)
    assert not [e for e in errors if 'fetching the script' not in e], errors
    b.close(); print('OK zaplanuj')
