# appname.js: the app name «ZooJournal» on the login / loading screens, the «More» footer, the PDF footer and the in-app notice.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
OLD = ['Dziennik działu ptaków', 'Журнал отдела птиц', 'Bird department log']
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    for lg in ['pl', 'ru', 'en']:
        h = p.evaluate(f"(() => {{ lang = '{lg}'; return loginScreen('loading') + loginScreen('form') + moreScreen(); }})()")
        assert h.count('ZooJournal') >= 3 and not any(o in h for o in OLD[:2]), (lg, h[:200])
    p.evaluate("lang = 'pl'; go({scr: 'more'})"); p.wait_for_timeout(200)
    assert 'ZooJournal' in p.locator('.ver').inner_text()
    p.evaluate("st.rep = {title: 't', html: repFoot()}; render()"); p.wait_for_timeout(200)
    assert 'ZooJournal' in p.evaluate("st.rep.html") and 'Dziennik działu' not in p.evaluate("st.rep.html")
    p.evaluate("st.rep = null; render(); ntfShow(['Tytuł', 'Treść', 'rec', ''])"); p.wait_for_timeout(200)
    assert p.locator('.ntpush em').inner_text().startswith('ZooJournal'), p.locator('.ntpush em').inner_text()
    assert p.title() == 'ZooJournal', p.title()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('appname passed: login, loading, More footer, PDF footer, in-app notice, page title.')
