# A staff user (not admin) can create a new animal, enclosure, species and drug — from the «+» → «Add new» list; the rows land in the
# (mock, RLS-like) database. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    p.evaluate("(() => { const u = __mock.db.profiles.find(x => x.id === myProfile.id); u.role = 'staff'; myProfile.role = 'staff'; render(); })()")
    assert p.evaluate("canWrite() && !isAdmin()")
    n = lambda t: p.evaluate(f"__mock.db.{t}.length")
    # species
    s0 = n('species'); click(p, '[data-fab]'); click(p, '[data-addnew=open]'); click(p, '[data-addnew=species]')
    p.fill('[data-ein="latin"]', 'Testus staffii'); p.fill('[data-ein="name_pl"]', 'Testowy gatunek')
    click(p, '[data-edsave]', t=800); assert n('species') == s0 + 1, p.evaluate("st.ed && st.ed.err")
    # place
    e0 = n('enclosures'); click(p, '[data-fab]'); click(p, '[data-addnew=open]'); click(p, '[data-addnew=place]')
    p.fill('[data-ein="name"]', 'Woliera testowa staff'); click(p, '[data-edsave]', t=800)
    assert n('enclosures') == e0 + 1, p.evaluate("st.ed && st.ed.err")
    # drug
    d0 = n('drugs'); click(p, '[data-fab]'); click(p, '[data-addnew=open]'); click(p, '[data-addnew=drug]')
    p.fill('[data-din="name"]', 'Lek testowy'); click(p, '[data-dsave]', t=800)
    assert n('drugs') == d0 + 1
    # animal (arrival) of the new species into the new place
    a0 = n('collection'); click(p, '[data-fab]'); click(p, '[data-addnew=open]'); click(p, '[data-addnew=animal]')
    p.fill('#spin', 'Testowy'); p.wait_for_timeout(300); click(p, '[data-spsel]')
    click(p, '[data-fv=sx0][data-s=f]'); click(p, '[data-fv=from][data-i="0"]')
    p.evaluate("st.add.mv.to = 'Woliera testowa staff'; render()")
    click(p, '.shfoot [data-save], [data-save]', t=900)
    assert n('collection') == a0 + 1, p.evaluate("st.add && st.add.err")
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('staff create passed: species, place, drug and animal created by a non-admin writer.')
