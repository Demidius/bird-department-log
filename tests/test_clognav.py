# Change-log rows open what they are about: animal card, record card, species card, place card, drug card, photo owner.
# Deleted objects and dev notes stay plain text. Reuses test_newui.py helpers; D.log is filled in the page.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    ids = p.evaluate("""(() => { const a = D.an[0], r = D.rec[0], s = [...D.sp.values()][0], pl = D.pl[0], now = new Date().toISOString();
      const E = (entity, entity_id, action, label, extra) => ({id: Math.random() + '', at: now, kind: 'user', actor: myProfile.id, entity, entity_id, action, label, extra});
      D.log = [E('collection', a.id, 'update', a.name), E('records', r.id, 'insert', 'rec'), E('species', s.id, 'insert', 'sp'), E('enclosures', pl.id, 'update', pl.name),
        E('photos', 'ph-x', 'insert', 'record', {owner: a.id}), E('records', 'gone', 'delete', 'x'), {id: 'd', at: now, kind: 'dev', ver: '77', summary: 'dev note', entity: 'app', action: 'note'}];
      go({scr: 'clog'}); return {a: a.id, r: r.id, s: s.id, pl: pl.id}; })()""")
    p.wait_for_timeout(300)
    assert p.locator('.cl.go').count() == 5, p.locator('.cl.go').count()
    assert p.locator('div.cl').count() == 2
    shot(p, 'clognav')
    for i, (scr, k, v) in enumerate([('card', 'ani', ids['a']), ('rcard', 'rec', ids['r']), ('scard', 'sp', ids['s']), ('pcard', 'plc', ids['pl']), ('card', 'ani', ids['a'])]):
        p.locator('.cl.go').nth(i).click(); p.wait_for_timeout(300)
        assert p.evaluate(f"st.scr === '{scr}' && st.{k} === '{v}'"), (i, p.evaluate("[st.scr, st.ani, st.rec, st.sp, st.plc]"))
        p.go_back(); p.wait_for_timeout(300)
        assert p.evaluate("st.scr") == 'clog', p.evaluate("st.scr")
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('clog nav passed: rows open animal, record, species, place and photo owner; back returns to the log.')
