"""Rotate a running phone journal, including a tab where the browser rejects native locks."""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])


def set_display(cdp, width, height, orientation, angle, screen_size=None):
    sw, sh = screen_size or (width, height)
    cdp.send('Emulation.setDeviceMetricsOverride', {
        'width': width, 'height': height, 'screenWidth': sw, 'screenHeight': sh,
        'deviceScaleFactor': 1, 'mobile': True, 'screenOrientation': {'type': orientation, 'angle': angle}
    })


with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    ctx.add_init_script("""window.lockRequests = [];
      ScreenOrientation.prototype.lock = async function (direction) {
        lockRequests.push(direction); throw new DOMException('Tab', 'NotSupportedError');
      };""")
    p = page(type('Device', (), {'new_page': lambda self, **kw: ctx.new_page()})())
    cdp = ctx.new_cdp_session(p)
    assert p.evaluate("window.screen instanceof Screen && typeof currentScreen === 'function'")
    assert p.evaluate("lockRequests.includes('portrait-primary')")
    assert p.locator('[rel=manifest]').get_attribute('href').endswith('manifest-phone.webmanifest')
    for w,h in [(844,390), (940,520)]:
        for mode,angle,rotation in [('landscapePrimary',90,'l'), ('landscapeSecondary',270,'r')]:
            set_display(cdp,w,h,mode,angle)
            p.wait_for_function("r => document.documentElement.dataset.rot === r", arg=rotation)
            p.locator('.bl-nav [data-scr=cal]').click()
            assert p.evaluate("st.scr === 'cal' && !isPC() && !document.querySelector('.pc-rail')")
            assert p.evaluate("""() => {
              const shell = document.getElementById('shell'), r = shell.getBoundingClientRect();
              return shell.offsetWidth === innerHeight && shell.offsetHeight === innerWidth &&
                Math.round(r.width) === innerWidth && Math.round(r.height) === innerHeight;
            }""")
            p.locator('#mgrid [data-day]').first.click()
            assert p.evaluate("st.dk === document.querySelector('#mgrid [data-day]').dataset.day")
            assert p.locator('.bl-nav').is_visible()
        set_display(cdp,h,w,'portraitPrimary',0)
        p.wait_for_function("document.documentElement.dataset.rot === ''")
    set_display(cdp,390,310,'portraitPrimary',0,(390,844))
    assert p.evaluate("document.documentElement.dataset.rot === ''")
    tablet = browser.new_context(viewport={'width':1180,'height':820}, is_mobile=True, has_touch=True)
    t = page(type('Device', (), {'new_page': lambda self, **kw: tablet.new_page()})())
    assert t.evaluate("isPC() && !document.documentElement.classList.contains('rot')")
    assert t.locator('[rel=manifest]').get_attribute('href').endswith('/manifest.webmanifest')
    normal, phone = (json.loads((HERE.parent / name).read_text()) for name in ('manifest.webmanifest','manifest-phone.webmanifest'))
    assert phone.pop('orientation') == 'portrait-primary' and normal.pop('orientation') == 'any' and phone == normal
    browser.close()

assert not [e for e in errors if 'fetching the script' not in e], errors
print('Phone rotation, taps, keyboard, tablet and install manifests: OK')
