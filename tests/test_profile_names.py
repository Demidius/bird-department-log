# Staff card: first name, last name, unit for documents (profiles.first_name / last_name / unit); they fill the euthanasia print window.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 900)
    uid = p.evaluate("me")
    p.evaluate("id => { document.querySelector('[data-uform]') || null; }", uid)
    p.evaluate("go({scr: 'more'})"); p.wait_for_timeout(200)
    p.evaluate("id => { const b = document.createElement('button'); b.dataset.uform = id; document.body.appendChild(b); b.click(); }", uid); p.wait_for_timeout(300)
    assert p.locator('[data-uin=fn]').count() == 1 and p.locator('[data-uin=ln]').count() == 1 and p.locator('[data-uin=unit]').count() == 1
    p.fill('[data-uin=fn]', 'Demid'); p.fill('[data-uin=ln]', 'Kowalski'); p.fill('[data-uin=unit]', 'Dział Ptaków')
    shot(p, 'profile-names'); assert not overflow(p), overflow(p)
    click(p, '[data-usave]', t=800)
    pr = p.evaluate("id => { const x = D.prof.get(id); return [x.first_name, x.last_name, x.unit]; }", uid)
    assert pr == ['Demid', 'Kowalski', 'Dział Ptaków'], pr
    # the print window takes them from my card
    rid = p.evaluate("""() => { const a = D.an.find(a => a.status !== 'out' && !a.grp); return addRecord('euth', a.name, a.species_id, {day: euDay(0)}, 'Powód', Date.now()).then(r => r.id); }""")
    p.wait_for_timeout(300); p.evaluate("id => { st.eup = Object.assign({id, c: ''}, euWho(me)); render(); }", rid); p.wait_for_timeout(300)
    assert [p.input_value(f'[data-eupf={k}]') for k in ('fn', 'ln', 'unit')] == ['Demid', 'Kowalski', 'Dział Ptaków']
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK profile names')
