# «Zadanie» (tasks.js): the tile in «Co zapisać?», «Jak często?» (Raz / W okresie / Regularnie), «Próbka do badania» with «Dodaj wynik».
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    p.evaluate("go({scr:'card', ani: D.an.find(a => a.status !== 'out' && !a.grp).id})"); p.wait_for_timeout(300)
    p.locator('[data-add=an]').click(); p.wait_for_timeout(200)
    assert p.locator('.kwmain > .kwtask').count() == 1, 'the tile opens the menu list'
    p.locator('.kwtask').click(); p.wait_for_timeout(200)
    assert p.evaluate("F().kind") == 'plan' and p.locator('[data-tkof]').count() == 3 and p.locator('[data-fv=pm]').count() == 0
    # «Albo»: treatment and observation open their forms
    assert p.locator('.tkalso [data-kind=tstart]').count() == 1 and p.locator('.tkalso [data-kind=watch]').count() == 1
    # one-time with a quick day
    click(p, '[data-fv=pk][data-i="0"]'); click(p, '[data-tkof=once]')
    assert p.evaluate("F().fv.pm") == 0 and p.evaluate("F().fv.d") == p.evaluate("ymd(today0() + 12 * 3600e3)"), 'Raz defaults to today'
    click(p, '[data-tkday="7"]'); assert p.evaluate("F().fv.d") == p.evaluate("ymd(today0() + 7 * DAY + 12 * 3600e3)")
    # regularly: the three ways, days of the week by default
    click(p, '[data-tkof=reg]'); assert p.evaluate("F().fv.pm") == 2 and p.locator('[data-fv=pm]').count() == 3 and p.locator('[data-fv=wd]').count() == 7
    click(p, '[data-tkof=period]'); assert p.evaluate("F().fv.pm") == 1 and p.locator('[data-in="fv.from"]').count() == 1
    # the sample
    click(p, '[data-tksample]'); assert p.evaluate("F().fv.pk") == 2 and p.locator('[data-fv=smat][aria-pressed=true]').count() == 1
    assert p.locator('[data-fv=pk][data-i="2"][aria-pressed=true]').count() == 0, '«Inny zabieg» is not shown as chosen'
    click(p, '[data-fv=smat][data-i="0"]'); click(p, '[data-save]', t=400); assert 'materia' in p.inner_text('#ferr').lower()
    click(p, '[data-fv=smat][data-i="1"]'); p.fill('[data-in="fv.slab"]', 'Vetlab'); click(p, '[data-tkof=once]')
    click(p, '[data-save]', t=700)
    r = p.evaluate("(r => ({id: r.id, f: r.f, t: recTitle(r)}))(D.rec.filter(x => x.k === 'plan').sort((a, b) => b.at - a.at)[0])")
    assert r['f']['pk'] == 2 and r['f']['sample'] == {'mat': [1], 'lab': 'Vetlab'} and r['f']['pm'] == 0, r['f']
    assert r['t'].startswith('Zadanie: Próbka do badania: Krew → Vetlab'), r['t']
    # a plain kind after the sample clears it
    # «Dodaj wynik»: a Zabieg record «Wynik badania: krew»
    p.evaluate("id => go({scr:'rcard', rec:id})", r['id']); p.wait_for_timeout(300)
    click(p, '[data-tkres]'); assert p.evaluate("[F().kind, F().fv.kind[0]]") == ['proc', 'Wynik badania: krew']
    p.locator('.bl-sheet textarea').first.fill('Bez pasożytów'); click(p, '[data-save]', t=700)
    p.evaluate("id => go({scr:'rcard', rec:id})", r['id']); p.wait_for_timeout(300)
    assert 'Bez pasożytów' in p.inner_text('.tkres'), p.inner_text('.tkres')
    # editing keeps the sample
    click(p, '[data-editrec]'); assert p.locator('[data-tksample][aria-pressed=true]').count() == 1 and p.input_value('[data-in="fv.slab"]') == 'Vetlab'
    click(p, '[data-fv=pk][data-i="0"]'); assert p.evaluate("F().fv.sample") is None
    shot(p, 'tasks'); assert not overflow(p), overflow(p)
    assert not [e for e in errors if 'fetching the script' not in e], errors
    b.close(); print('OK tasks')
