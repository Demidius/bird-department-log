# «Uraz / objaw»: «Kto zauważył» (a colleague or typed), «Postaw pod obserwację» with how long / how often.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        a = p.evaluate("D.an.filter(a => a.status === 'active' && !a.grp)[0].id")
        p.evaluate("id => { newAdd({kind: 'injury', step: 'form', ani: id}); render(); }", a); p.wait_for_timeout(300)
        click(p, '[data-fv=what][data-i="0"]')
        assert p.locator('select[data-in="fv.seen"]').count() == 1 and p.locator('[data-in="fv.seenx"]').count() == 0
        p.select_option('select[data-in="fv.seen"]', '_'); p.wait_for_timeout(300)
        p.fill('[data-in="fv.seenx"]', 'Zwiedzający przy wolierze')
        assert p.locator('.wopts').count() == 0
        click(p, '[data-fv=watch][data-i=t]')
        assert p.locator('[data-fv=wuntil][aria-pressed=true]').count() == 1 and p.locator('[data-fv=wfreq][aria-pressed=true]').count() == 1
        click(p, '[data-fv=wuntil][data-i="2"]'); click(p, '[data-fv=wfreq][data-i="0"]')
        shot(p, f'injury-seen-{w}'); assert not overflow(p), overflow(p)
        click(p, '[data-save]', t=800)
        r = p.evaluate("id => { const a = anById(id); const rs = D.rec.filter(r => r.bird === a.name).sort((x, y) => y.at - x.at); return [rs.find(r => r.k === 'injury').f, rs.find(r => r.k === 'watch').f]; }", a)
        assert r[0]['seen'] == '_' and r[0]['seenx'] == 'Zwiedzający przy wolierze', r[0]
        assert r[1]['until'] == 2 and r[1]['freq'] == 0, r[1]
        # a colleague
        p.evaluate("id => { newAdd({kind: 'injury', step: 'form', ani: id}); render(); }", a); p.wait_for_timeout(300)
        click(p, '[data-fv=what][data-i="0"]'); p.select_option('select[data-in="fv.seen"]', p.evaluate("me")); click(p, '[data-save]', t=800)
        rid = p.evaluate("id => { const a = anById(id); return D.rec.filter(r => r.bird === a.name && r.k === 'injury').sort((x, y) => y.at - x.at)[0].id; }", a)
        p.evaluate("id => go({scr: 'rcard', rec: id})", rid); p.wait_for_timeout(300)
        assert 'Kto zauważył' in p.inner_text('#app'), p.inner_text('#app')[:500]
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK injury seen')
