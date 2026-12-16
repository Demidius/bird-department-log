# updcheck.js: while the app is open, a new release (CACHE in sw.js changes) shows «Jest nowa wersja · Odśwież»; × hides it until the next one.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
VER = {'v': 'zoo-log-v100'}
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 844)
        p.route("https://zoo.test/sw.js*", lambda r: r.fulfill(status=200, content_type="text/javascript", body=f"const CACHE = '{VER['v']}';"))
        VER['v'] = 'zoo-log-v100'
        p.evaluate("UPD.base = null; UPD.seen = null; updCheck(true)"); p.wait_for_function("UPD.base === 'zoo-log-v100'")
        p.evaluate("updCheck(true)"); p.wait_for_timeout(300); assert p.locator('#updbar').count() == 0  # same version
        VER['v'] = 'zoo-log-v101'
        p.evaluate("updCheck(true)"); p.wait_for_selector('#updbar')
        assert 'Jest nowa wersja' in p.locator('#updbar').inner_text()
        shot(p, f'updcheck-{w}')
        click(p, '[data-upd=x]'); assert p.locator('#updbar').count() == 0
        p.evaluate("updCheck(true)"); p.wait_for_timeout(300); assert p.locator('#updbar').count() == 0  # dismissed this one
        VER['v'] = 'zoo-log-v102'
        p.evaluate("updCheck(true)"); p.wait_for_selector('#updbar')  # the next one shows again
        # throttled: a focus right after does not fetch again
        n = p.evaluate("UPD.last"); p.evaluate("updCheck()"); assert p.evaluate("UPD.last") == n
        # «Odśwież» reloads the page
        p.evaluate("window.__marker = 1")
        with p.expect_navigation(): p.locator('[data-upd=go]').click()
        assert p.evaluate("typeof window.__marker") == 'undefined'
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e and 'sw.js' not in e], errors
print('updcheck passed: same version — nothing, new version — bar, × hides until the next, throttled, «Odśwież» reloads.')
