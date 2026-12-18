# «Zabieg»: «Inny — wpisz…» at the end of the chips — the own variant is saved with the chosen ones, shown in the title and kept when editing.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a0 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id"); p.evaluate("id => go({scr: 'card', ani: id})", a0); p.wait_for_timeout(300)
    click(p, '[data-add=an]'); click(p, '[data-kind=proc]')
    x = p.locator('.chipx[data-fvx=kind]'); assert x.count() == 1
    assert p.evaluate("(() => { const c = document.querySelector('.chipx').closest('.bl-chips'); return !!c.lastElementChild.querySelector('.chipx') || c.lastElementChild.matches('.chipx'); })()"), 'the input closes the chips'
    click(p, '[data-fv=kind][data-i="2"]')
    x.fill('Usunięcie kleszcza'); assert p.evaluate("F().fv.kind") == [2, 'Usunięcie kleszcza'], p.evaluate("F().fv.kind")
    assert p.evaluate("document.activeElement.dataset.fvx") == 'kind', 'typing must not lose focus'
    shot(p, 'procother'); assert not overflow(p), overflow(p)
    click(p, '[data-save]', t=700)
    r = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'proc' || r.type === 'proc').pop()")
    assert r['f']['kind'] == [2, 'Usunięcie kleszcza'], r['f']
    t = p.evaluate("recTitle(D.rec.find(x => x.id === '%s'))" % r['id']); o2 = p.evaluate("OPT[F() && F().fv.m ? 'proc_m' : 'proc']()[2]") if False else None
    assert 'Usunięcie kleszcza' in t and ',' in t, t
    # edit keeps it; clearing the text removes it
    p.evaluate("id => go({scr: 'rcard', rec: id})", r['id']); p.wait_for_timeout(300)
    assert 'Usunięcie kleszcza' in p.inner_text('.rhero')
    click(p, '[data-editrec]'); assert p.input_value('.chipx[data-fvx=kind]') == 'Usunięcie kleszcza'
    p.fill('.chipx[data-fvx=kind]', ''); assert p.evaluate("F().fv.kind") == [2]
    # one choice only (pick with a single value): the text stands for the value
    assert p.evaluate("pick('proc', 'Coś innego')") == 'Coś innego' and p.evaluate("pick('proc', [1, 'X'])").endswith(', X')
    assert not [e for e in errors if 'fetching the script' not in e], errors
    b.close(); print('OK proc other')
