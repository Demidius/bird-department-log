# scrollbars.js: with a mouse (hover + fine pointer) a thin scrollbar in every scrolling area, visible only while the mouse is over it;
# with a touch screen (phone / tablet) scrollbars stay hidden.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
SB = "sel => { const e = document.querySelector(sel), c = getComputedStyle(e); return [c.scrollbarWidth, c.scrollbarColor, e.offsetWidth - e.clientWidth, e.scrollHeight > e.clientHeight]; }"
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 1280, 600)
    p.evaluate("go({scr: 'more'})"); p.wait_for_timeout(300)
    sel = p.evaluate("""() => { const e = [...document.querySelectorAll('#app *')].find(e => { const c = getComputedStyle(e); return /auto|scroll/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 20 && e.clientHeight > 200; });
      e.setAttribute('data-sbtest', '1'); return '[data-sbtest]'; }""")
    p.mouse.move(2, 2); p.wait_for_timeout(100)
    w, col, gap, scrolls = p.evaluate(SB, sel)
    assert w == 'thin' and 'rgba(0, 0, 0, 0)' in col and scrolls, (w, col, gap, scrolls)
    box = p.locator(sel).first.bounding_box(); p.mouse.move(box['x'] + box['width'] / 2, box['y'] + 80); p.wait_for_timeout(100)
    w2, col2, gap2, _ = p.evaluate(SB, sel)
    assert 'rgba(0, 0, 0, 0) rgba' not in col2 and col2 != col, col2
    p.mouse.move(2, 2); p.wait_for_timeout(100); assert p.evaluate(SB, sel)[1] == col  # hidden again
    p.close()
    # a phone (touch): hidden as before
    class Touch:  # the same page, on a touch phone
        def new_page(self, **kw): return b.new_page(has_touch=True, is_mobile=True, **kw)
    p = page(Touch(), 390, 844)
    assert not p.evaluate("matchMedia('(hover:hover) and (pointer:fine)').matches")
    assert p.evaluate("getComputedStyle(document.querySelector('.scroll')).scrollbarWidth") == 'none'
    p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('scrollbars passed: thin, transparent until hover, visible on hover, hidden after, touch: hidden.')
