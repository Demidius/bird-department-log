# Journal order within a day (jsort.js): «Czas» / «Zwierzę / woliera» — records of one animal together in a light frame, the choice remembered.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        p.evaluate("""() => { const as = D.an.filter(a => a.status !== 'out' && !a.grp).slice(0, 2), t = Date.now() - 60e3;
          return Promise.all([[0, 0], [1, 1], [0, 2], [1, 3], [0, 4]].concat([...Array(8)].map((_, n) => [n % 2, 20 + n])).map(([i, n]) => addRecord('obs', as[i].name, as[i].species_id, {}, 'jsort ' + n, n >= 20 ? t - 864e5 - n * 60e3 : t - n * 60e3))); }""")
        p.wait_for_timeout(300); p.evaluate("go({scr: 'logs'})"); p.wait_for_timeout(300)
        assert p.locator('[data-jsort]').count() == 2 and p.locator('.jgrp').count() == 0
        # the category chips fit the screen (icons only on a phone)
        rs = p.evaluate("[...document.querySelectorAll('[data-flt]')].map(b => [b.getBoundingClientRect().right, b.getAttribute('aria-label')])")
        assert len(rs) == 6 and all(r[0] <= p.evaluate('innerWidth') for r in rs) and all(r[1] for r in rs), rs
        assert p.evaluate("new Set([...document.querySelectorAll('.jflt')].map(b => b.offsetTop)).size") == 1  # one line: icons when the names don't fit
        click(p, '[data-flt=health]', t=200); assert p.evaluate("st.flt") == 'health'; click(p, '[data-flt=all]', t=200)
        notes = lambda: p.evaluate("[...document.querySelectorAll('.bl-rec')].map(e => e.innerText).filter(t => t.includes('jsort ')).map(t => t.match(/jsort (\\d)/)[1])")
        assert notes()[:5] == ['0', '1', '2', '3', '4'], notes()
        click(p, '[data-jsort=who]', t=300)
        assert notes()[:5] == ['0', '2', '4', '1', '3'], notes()
        g = p.locator('.jgrp').first; assert g.count() and g.locator('.bl-rec').count() >= 3
        shot(p, f'jsort-{w}'); assert not overflow(p), overflow(p)
        assert p.evaluate("localStorage.getItem('jsort')") == 'who'
        p.evaluate("st.jsort = null; go({scr: 'now'}); go({scr: 'logs'})"); p.wait_for_timeout(300)
        assert p.evaluate("st.jsort") == 'who' and p.locator('[data-jsort=who][aria-pressed=true]').count() == 1
        # a record shared by several animals gets its own heading
        p.evaluate("""() => { const as = D.an.filter(a => a.status !== 'out' && !a.grp).slice(0, 3), m = 'm' + Math.random();
          return Promise.all(as.map(a => addRecord('score', a.name, a.species_id, {multiId: m}, '', Date.now() - 30e3))).then(() => render()); }"""); p.wait_for_timeout(400)
        hs = p.evaluate("[...document.querySelectorAll('.jgrp')].filter(g => g.querySelector('.jr-shared')).map(g => g.querySelector('.jgh').innerText)")
        assert hs and 'Kilka zwierząt' in hs[0] and '3 zwierzęta' in hs[0], hs
        assert p.locator('.jgh').count() >= 1 and p.evaluate("getComputedStyle(document.querySelector('.jgrp')).borderTopStyle") == 'none'
        # the day heading stays at the top while scrolling
        p.evaluate("() => { const s = document.querySelector('.scr-logs .scroll'); s.scrollTop = 300; }"); p.wait_for_timeout(200)
        top = p.evaluate("(() => { const s = document.querySelector('.scr-logs .scroll').getBoundingClientRect().top; const hs = [...document.querySelectorAll('.log-day')].map(h => h.getBoundingClientRect().top - s); return hs; })()")
        shot(p, f'jsort-sticky-{w}')
        assert any(-2 < t < 12 for t in top), top
        p.evaluate("go({scr: 'logs'})"); p.wait_for_timeout(200); click(p, '[data-jsort=time]', t=200)
        if w == 1280:
            # a record open on the right: one frame (the row), chips still one line
            p.locator('.stack .bl-rec:not(.jr-shared)').first.click(); p.wait_for_timeout(400)
            assert p.locator('.pcsel').count() == 1, p.locator('.pcsel').count()
            assert p.evaluate("new Set([...document.querySelectorAll('.jflt')].map(b => b.offsetTop)).size") == 1
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK journal order')
