# «Dziennik zmian» → «Rozwój» in the interface language (change_log.extra {pl,ru,en}); e-mail reports: «Zmiany w aplikacji» checkbox (report_subs.include_dev).
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        p.evaluate("""() => { D.log.unshift({id: 'd1', kind: 'dev', entity: 'app', action: 'note', summary: 'Polski tekst', at: new Date().toISOString(), extra: {pl: 'Polski tekst', ru: 'Русский текст', en: 'English text'}},
                                         {id: 'd2', kind: 'dev', entity: 'app', action: 'note', summary: 'Tylko stary', at: new Date().toISOString(), extra: {}}); go({scr: 'clog'}); }""")
        p.wait_for_timeout(300); click(p, '[data-cltab=dev]')
        for lg, txt in (('pl', 'Polski tekst'), ('ru', 'Русский текст'), ('en', 'English text')):
            p.evaluate("l => { lang = l; render(); }", lg); p.wait_for_timeout(200)
            t = p.inner_text('#app'); assert txt in t and 'Tylko stary' in t, (lg, t[:400])
        shot(p, f'devlog-en-{w}')
        p.evaluate("() => { lang = 'pl'; go({scr: 'reports'}); }"); p.wait_for_timeout(300)
        click(p, '[data-rpnew]')
        assert p.locator('[data-rpdev]').count() == 1 and p.locator('[data-rpdev][aria-pressed=true]').count() == 1 and p.locator('[data-rpall][aria-pressed=true]').count() == 1
        click(p, '[data-rpdev]'); assert p.locator('[data-rpdev][aria-pressed=false]').count() == 1
        p.evaluate("() => { st.rform.v.kinds = []; render(); }"); p.wait_for_timeout(200)
        p.fill('#rpemail', 'a@example.com')
        click(p, '[data-rpdev]'); assert p.locator('[data-rpdev][aria-pressed=true]').count() == 1
        shot(p, f'report-dev-{w}'); assert not overflow(p), overflow(p)
        click(p, '[data-rpsave]', t=800)
        r = p.evaluate("() => sb.from('report_subs').select('*').then(x => [x.data, st.rform && st.rform.err])")
        assert r[0] and r[0][-1]['include_dev'] is True and r[0][-1]['kinds'] == [], r
        assert 'zmiany w aplikacji' in p.inner_text('#app').lower()
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK devlog i18n')
