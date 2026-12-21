# «Wniosek o eutanazję» (euth.js): form (reason required, planned day, who to notify), «Teraz» card every day, move / cancel / done → departure, print with a comment.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        a = p.evaluate("(() => { const a = D.an.find(a => a.status !== 'out' && !a.grp); return {id: a.id, name: a.name}; })()")
        p.evaluate("id => go({scr: 'card', ani: id})", a['id']); p.wait_for_timeout(300)
        p.locator('[data-add=an]').first.click(); p.wait_for_timeout(200)
        p.locator('[data-kwcat=health]').click(); p.wait_for_timeout(150)
        kinds = p.evaluate("[...document.querySelectorAll('.kwopen [data-kind]')].map(b => b.dataset.kind)")
        assert kinds.index('euth') == kinds.index('tstart') + 1, kinds
        p.locator('.kwopen [data-kind=euth]').click(); p.wait_for_timeout(250)
        assert p.locator('[data-euday]').count() == 2 and p.locator('[data-eudate]').count() == 1
        shot(p, f'euth-form-{w}'); assert not overflow(p), overflow(p)
        click(p, '[data-save]', t=300); assert 'powód' in p.locator('#ferr').inner_text().lower()
        p.fill('textarea[data-in=note]', 'Nieuleczalne złamanie skrzydła')
        click(p, '[data-euday="1"]')
        click(p, '[data-save]', t=600)
        r = p.evaluate("D.rec.filter(r => r.k === 'euth').pop()")
        assert r and r['note'].startswith('Nieuleczalne') and r['f']['day'] == p.evaluate("euDay(1)"), r
        # «Teraz»
        p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
        card = p.locator('.bl-task.eut'); assert card.count() == 1, p.inner_text('#app')[:500]
        assert 'jutro' in card.inner_text().lower() and 'Nieuleczalne' in card.inner_text()
        shot(p, f'euth-now-{w}')
        click(p, f'[data-eumove="{r["id"]}"]', t=400)
        assert p.evaluate("rid => euDayOf(D.rec.find(x => x.id === rid))", r['id']) == p.evaluate("euDay(1)")
        # print: comment window → preview with the request, the comment, signatures
        click(p, f'[data-euprint="{r["id"]}"]', t=300); assert p.locator('#euc').count() == 1
        shot(p, f'euth-printc-{w}')
        assert p.locator('[data-eupwho]').count() == 1 and p.locator('[data-eupf=fn]').count() == 1
        p.select_option('[data-eupwho]', '_'); p.wait_for_timeout(200)
        assert p.input_value('[data-eupf=fn]') == ''
        p.fill('[data-eupf=fn]', 'Andżelika'); p.fill('[data-eupf=ln]', 'Gackowska'); p.fill('[data-eupf=unit]', 'Kierownik Działu Rehabilitacji')
        p.fill('#euc', 'Stan bez poprawy od tygodnia'); click(p, '[data-eugo]', t=1200)
        doc = p.locator('.repdoc').inner_text()
        assert 'Nieuleczalne' in doc and 'Stan bez poprawy' in doc and 'Lekarz weterynarii' in doc and 'Proszę o przeprowadzenie eutanazji' in doc and 'Zdarzenia i obserwacje' in doc and 'Opis stanu zdrowia' in doc and 'Dane wnioskującego' not in doc and 'Przyczyny' in doc and 'Andżelika Gackowska' in doc and 'Kierownik Działu Rehabilitacji' in doc and 'Login' not in doc, doc[:600]
        assert p.locator('.repdoc .eupb').count() == 2  # letter | card | events, each from a new page
        shot(p, f'euth-doc-{w}'); click(p, '[data-repclose]', t=300)
        if w == 390:
            # cancel
            p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(200)
            click(p, f'[data-eucancel="{r["id"]}"]', t=300); p.locator('[data-ask=yes], .cfbox .bl-btn.danger, .cfbox [data-cf=yes]').first.click(); p.wait_for_timeout(500)
            assert p.locator('.bl-task.eut').count() == 0 and p.evaluate("rid => euState(D.rec.find(x => x.id === rid)).s", r['id']) == 'cancel'
        else:
            # done → departure form with «Eutanazja», saving puts the card out
            p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(200)
            click(p, f'[data-eudone="{r["id"]}"]', t=400)
            assert p.evaluate("F().kind") == 'leave' and p.evaluate("F().fv.why") == 1 and p.evaluate("F().fv.euth") == r['id']
            shot(p, f'euth-leave-{w}')
            click(p, '[data-save]', t=800)
            assert p.evaluate("id => D.an.find(a => a.id === id).status", a['id']) == 'out'
            assert p.evaluate("rid => euState(D.rec.find(x => x.id === rid)).s", r['id']) == 'done'
            assert p.locator('.bl-task.eut').count() == 0
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK euthanasia request')
