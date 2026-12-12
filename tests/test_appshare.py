# appshare.js: «Więcej» has a share button before «refresh»; it uses the system share sheet, or copies the app link.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(200); assert p.locator('[data-appshare]').count() == 0
    p.evaluate("go({scr: 'more'})"); p.wait_for_timeout(200)
    assert p.locator('.hd > [data-appshare] + .sync').count() == 1
    shot(p, 'appshare')
    p.evaluate("window.__sh = null; navigator.share = d => { window.__sh = d; return Promise.resolve(); }")
    click(p, '[data-appshare]', t=300)
    sh = p.evaluate("window.__sh"); assert sh and sh['url'] == 'https://demidius.github.io/bird-department-log/v2/' and sh['title'] == 'ZooJournal', sh
    p.evaluate("delete navigator.share; Object.defineProperty(navigator, 'share', {value: undefined, configurable: true}); window.__cp = null; navigator.clipboard.writeText = t => { window.__cp = t; return Promise.resolve(); }")
    click(p, '[data-appshare]', t=300)
    assert p.evaluate("window.__cp") == 'https://demidius.github.io/bird-department-log/v2/' and 'skopiowany' in p.locator('#toast').inner_text()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('appshare passed: button only in «More», system share sheet, copy fallback.')
