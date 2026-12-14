# spdesc.js: species card — «W dziale», then «Opis gatunku» (folded at first; facts, «Missing data», wild / zoo texts),
# then photos, notes, latest records; phone and computer.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
SEED = """(() => { const s = [...D.sp.values()][0];
  s.info = Object.assign(s.info || {}, {order: 'Gołębiowe', family: 'Gołębiowate', size: 'ok. 38–50 cm', life: 'ok. 10 lat', incub_days: 23}); go({scr: 'scard', sp: s.id}); })()"""
ORDER = "[...document.querySelectorAll('.cardscr .scroll > .sec')].map(e => e.textContent.trim().split(/[ ·\\n]/)[0].toLowerCase())"
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w, h in [(390, 844), (1366, 640)]:
        p = page(b, w, h); p.evaluate(SEED); p.wait_for_timeout(300)
        o = p.evaluate(ORDER)
        assert o[:4] == ['w', 'opis', 'zdjęcia', 'notatki'] and o[-1] == 'ostatnie', o
        assert p.locator('.ffacts').count() == 0 and p.locator('[data-sptab]').count() == 0, 'folded at first'
        assert p.locator('[data-spdesc]').get_attribute('aria-expanded') == 'false'
        p.click('[data-spdesc]'); p.wait_for_timeout(250)
        assert p.locator('.spdescb .ffacts > div').count() >= 4 and p.locator('.spdescb [data-sptab]').count() == 2
        assert p.locator('.sptop .ffacts, .scroll > .ffacts').count() == 0, 'facts only in the description'
        p.click('.spdescb [data-sptab="zoo"]'); p.wait_for_timeout(250)
        assert p.locator('.spdescb').count() == 1, 'stays open while switching wild / zoo'
        shot(p, f'spdesc{w}')
        p.click('[data-spdesc]'); p.wait_for_timeout(250)
        assert p.locator('.spdescb').count() == 0
        # another species opens folded
        p.click('[data-spdesc]'); p.evaluate("go({scr: 'scard', sp: [...D.sp.values()][1].id})"); p.wait_for_timeout(250)
        assert p.locator('.spdescb').count() == 0
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('spdesc passed: order, folded description with all facts, photos after it.')
