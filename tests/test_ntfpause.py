# ntfpause.js «Urlop od powiadomień»: chips / date set a pause (notify_pause), the screen and «Więcej» show it, «Wznów teraz» ends it.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
row = lambda p: p.evaluate("(__mock.db.notify_pause.find(x => x.user_id === __mock.users[0].id) || {}).until || null")
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 844); p.context.grant_permissions(['notifications'], origin='https://zoo.test')
        p.evaluate("window.__PROTO = {}; LOAD.ntf().then(render)"); p.wait_for_timeout(200)
        click(p, '[data-scr=more]'); click(p, '[data-scr=ntf]')
        assert p.locator('.ntpause').count() == 1 and p.locator('.ntpause.on').count() == 0
        shot(p, f'ntfpause-off-{w}')
        click(p, '[data-ntp="3"]', t=400)
        u = row(p); assert u and p.evaluate("u => new Date(u).getTime() === midnight(today0() + 3 * DAY + DAY / 2)", u), u
        assert p.locator('.ntpause.on').count() == 1 and 'Wznów teraz' in p.inner_text('.ntpause')
        shot(p, f'ntfpause-on-{w}')
        click(p, '[data-scr=more]') if p.locator('[data-scr=more]').count() else None
        p.evaluate("go({scr: 'more'})"); p.wait_for_timeout(200)
        assert 'urlop do' in p.locator('[data-scr=ntf]').inner_text()
        p.evaluate("go({scr: 'ntf'})"); p.wait_for_timeout(200)
        # reload keeps it (from the table)
        p.evaluate("NTP.until = 0; LOAD.ntf().then(render)"); p.wait_for_timeout(300); assert p.locator('.ntpause.on').count() == 1
        click(p, '[data-ntp="0"]', t=400)
        assert row(p) is None and p.locator('.ntpause.on').count() == 0
        # a date: back the day after it
        d = p.evaluate("ymd(today0() + 5 * DAY + DAY / 2)")
        p.locator('[data-ntpdate]').fill(d); p.wait_for_timeout(400)
        assert p.evaluate("u => new Date(u).getTime() === midnight(today0() + 6 * DAY + DAY / 2)", row(p))
        click(p, '[data-ntp="0"]', t=400)
        # an ended pause shows as off
        p.evaluate("NTP.until = Date.now() - 1000; render()"); assert p.locator('.ntpause.on').count() == 0
        assert not overflow(p), overflow(p)
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('ntfpause passed: chips and date set the pause, screen and «Więcej» show it, kept after reload, «Wznów teraz» ends it, ended = off.')
