# Data entry polish (entry.js, kindmenu.js, forms): synonyms, required marks, drafts, «Więcej opcji», «Jak ostatnio», «Ostatnio», stool fields.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
def form(p, a, k):
    p.evaluate("st.add = null"); p.evaluate("id => go({scr:'card', ani: id})", a); p.wait_for_timeout(150)
    p.locator('[data-add=an]').click(); p.wait_for_timeout(150); click(p, f'[data-kind={k}]', t=300)
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp && isBird(spBy(a.species_id))).id")
    # synonyms
    p.evaluate("id => go({scr:'card', ani: id})", a); p.wait_for_timeout(150); p.locator('[data-add=an]').click(); p.wait_for_timeout(200)
    for q, want in [('waga', 'Ważenie'), ('pazury', 'Zabieg'), ('kupa', 'Wypróżnienie'), ('probka', 'Zaplanuj')]:
        p.fill('[data-kwq]', q); p.wait_for_timeout(120); got = p.locator('.kwres [data-kind], .kwres [data-plg]').all_inner_texts(); assert any(want in g for g in got), (q, got)
    p.fill('[data-kwq]', 'waga'); p.wait_for_timeout(100); assert p.locator('.kwres [data-kind]').all_inner_texts() == ['Ważenie']
    # required marks, outlined after a failed save
    form(p, a, 'tstart'); assert p.locator('.bl-field.req').count() == 1 and p.locator('.bl-field.miss').count() == 0
    click(p, '[data-save]', t=300); assert p.locator('.bl-field.miss').count() == 1
    # «Więcej opcji»
    assert not p.locator('.rxfrom').is_visible() and not p.locator('[data-in="fv.reason"]').is_visible()
    click(p, '[data-rxmore]'); assert p.locator('.rxfrom').is_visible() and p.locator('[data-in="fv.reason"]').is_visible() and p.locator('.rxmore').count() == 0
    p.fill('#medin', 'Meloksykam'); p.fill('[data-in="fv.dose"]', '0,2 ml'); click(p, '[data-fv=route][data-i="0"]') if p.locator('[data-fv=route][data-i="0"]').count() else None
    click(p, '[data-save]', t=600)
    # «Jak ostatnio» in «Podanie leku»: the newest one
    form(p, a, 'tdose'); assert 'Meloksykam' in p.inner_text('.lastbtn')
    p.evaluate("F().fv = {}; render()"); p.wait_for_timeout(150); click(p, '[data-jak]'); assert p.evaluate("[F().fv.drug, F().fv.dose]") == ['Meloksykam', '0,2 ml']
    p.fill('[data-in="fv.dose"]', '0,3 ml'); click(p, '[data-save]', t=600)
    form(p, a, 'tdose'); assert '0,3 ml' in p.inner_text('.lastbtn'), 'updated by the newest dose'
    # stool fields, in the title and the details
    form(p, a, 'stool'); click(p, '[data-fv=scons][data-i="1"]'); click(p, '[data-fv=smix][data-i="0"]'); click(p, '[data-save]', t=600)
    r = p.evaluate("(r => ({t: recTitle(r), d: recDetails(r)}))(D.rec.filter(x => x.k === 'stool').sort((a, b) => b.at - a.at)[0])")
    assert r['t'].endswith(': luźna') and ['Domieszki', 'Krew'] in r['d'], r
    # «Ostatnio» in the menu
    p.evaluate("st.add = null; id => 0"); p.evaluate("id => go({scr:'card', ani: id})", a); p.wait_for_timeout(150); p.locator('[data-add=an]').click(); p.wait_for_timeout(200)
    rec = p.locator('.kwrecent [data-kind]').all_inner_texts(); assert rec[:2] == ['Wypróżnienie', 'Podanie leku'], rec
    # a draft survives a lost session and is offered on «Teraz»; saving drops it
    form(p, a, 'obs'); p.fill('.bl-sheet textarea', 'szkic'); p.wait_for_timeout(500)
    p.evaluate("EN_LIVE = false; st.add = null; go({scr:'now'})"); p.wait_for_timeout(300)
    assert p.locator('.drafttip').count() == 1; click(p, '[data-draft=go]', t=300); assert p.evaluate("F().note") == 'szkic'
    click(p, '[data-save]', t=600); assert p.evaluate("store.get('zoo-draft-' + me)") is None
    # «Kiedy» button, the plan form title
    form(p, a, 'obs'); assert p.locator('.atbtn').count() == 1
    p.evaluate("st.add = null"); p.evaluate("id => go({scr:'card', ani: id})", a); p.wait_for_timeout(150); p.locator('[data-add=an]').click(); p.wait_for_timeout(150); click(p, '[data-plg=health]', t=300)
    assert 'Zaplanuj' in p.inner_text('.bl-sheet .head h3')
    assert not [e for e in errors if 'fetching the script' not in e], errors
    b.close(); print('OK entry')
