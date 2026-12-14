# photozoom.js: zoom (wheel, double click, pinch, drag when zoomed) and full screen in the photo viewer.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
PSW = (HERE / 'test_photoswipe.py').read_text()
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
SEED = PSW.split('SEED = """', 1)[1].split('"""', 1)[0].replace('width="40" height="30"><rect width="40" height="30"', 'width="1600" height="1200"><rect width="1600" height="1200"')
SC = "(() => { const t = getComputedStyle(document.querySelector('.lbx .lbimg img')).transform; return t === 'none' ? 1 : new DOMMatrix(t).a; })()"
PT = "((type, id, x, y) => document.querySelector('.lbx .lbimg img').dispatchEvent(new PointerEvent(type, {pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, isPrimary: id === 1})))"
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w, h in ((390, 844), (1280, 800)):
        p = page(b, w, h)
        p.evaluate(SEED)
        p.evaluate("go({scr: 'rcard', rec: _r})"); p.wait_for_timeout(250)
        p.locator('[data-open]').first.click(); p.wait_for_timeout(300)
        assert p.evaluate(SC) == 1
        # wheel zoom
        r = p.locator('.lbx .lbimg img').bounding_box(); cx, cy = r['x'] + r['width'] / 2, r['y'] + r['height'] / 2
        p.mouse.move(cx, cy); p.mouse.wheel(0, -400); p.wait_for_timeout(150)
        s = p.evaluate(SC); assert s > 1.5, s
        assert p.evaluate("document.querySelector('.lbx').classList.contains('pzon')")
        shot(p, f'photozoom-{w}')
        # wheel back out
        p.mouse.wheel(0, 3000); p.wait_for_timeout(150); assert p.evaluate(SC) == 1
        # double click toggles
        p.mouse.dblclick(cx, cy); p.wait_for_timeout(300); assert abs(p.evaluate(SC) - 2.5) < 0.01
        p.mouse.dblclick(cx, cy); p.wait_for_timeout(300); assert p.evaluate(SC) == 1
        # pinch with two fingers, then the viewer stays open, a swipe does not change the photo
        cnt = p.locator('.pscount').inner_text()
        p.evaluate(f"{PT}('pointerdown', 1, {cx - 40}, {cy}); {PT}('pointerdown', 2, {cx + 40}, {cy});")
        p.evaluate(f"{PT}('pointermove', 1, {cx - 100}, {cy}); {PT}('pointermove', 2, {cx + 100}, {cy});")
        p.evaluate(f"{PT}('pointerup', 1, {cx - 100}, {cy}); {PT}('pointerup', 2, {cx + 100}, {cy});"); p.wait_for_timeout(100)
        s = p.evaluate(SC); assert 2.3 < s < 2.7, s
        swipe = "(dx => { const el = document.querySelector('.lbx .lbimg'), T = (x) => new Touch({identifier: 1, target: el, clientX: x, clientY: 400}); el.dispatchEvent(new TouchEvent('touchstart', {touches: [T(200)], changedTouches: [T(200)], bubbles: true})); el.dispatchEvent(new TouchEvent('touchend', {touches: [], changedTouches: [T(200 + dx)], bubbles: true})); })"
        p.evaluate(swipe + "(-120)"); p.wait_for_timeout(300)
        assert p.locator('.pscount').inner_text() == cnt and p.locator('.lbx').count() == 1
        # drag moves the zoomed photo
        t0 = p.evaluate("new DOMMatrix(getComputedStyle(document.querySelector('.lbx .lbimg img')).transform).e")
        p.evaluate(f"{PT}('pointerdown', 1, {cx}, {cy}); {PT}('pointermove', 1, {cx + 60}, {cy}); {PT}('pointerup', 1, {cx + 60}, {cy});")
        t1 = p.evaluate("new DOMMatrix(getComputedStyle(document.querySelector('.lbx .lbimg img')).transform).e")
        assert t1 > t0 + 30, (t0, t1)
        # next photo starts unzoomed
        p.keyboard.press('ArrowRight'); p.wait_for_timeout(300); assert p.evaluate(SC) == 1
        # full screen
        assert p.locator('.lbx [data-pzfs]').count() == 1
        p.locator('.lbx [data-pzfs]').click(); p.wait_for_timeout(300)
        assert p.evaluate("document.documentElement.classList.contains('pzfull')")
        bx = p.locator('.lbx').bounding_box(); assert bx['x'] == 0 and bx['y'] == 0 and bx['width'] == w and bx['height'] == h, bx
        shot(p, f'photozoom-full-{w}')
        p.keyboard.press('ArrowRight'); p.wait_for_timeout(300)
        assert p.evaluate("document.documentElement.classList.contains('pzfull')")  # stays while going through photos
        p.locator('.lbx [data-pzfs]').click(); p.wait_for_timeout(300)
        assert not p.evaluate("document.documentElement.classList.contains('pzfull')")
        p.locator('.lbx [data-pzfs]').click(); p.wait_for_timeout(200)
        p.locator('.lbx .lbc').click(); p.wait_for_timeout(300)
        assert p.locator('.lbx').count() == 0 and not p.evaluate("document.documentElement.classList.contains('pzfull')")
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('photozoom passed: wheel, double click, pinch, drag, no swipe when zoomed, reset on next photo, full screen on / off / closes with viewer.')
