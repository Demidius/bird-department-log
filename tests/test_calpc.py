# calpc.js: computer calendar. Laptops: the month on the left, the chosen day's list in the right column; a record opened
# from it replaces the day, «back» returns to the day. Big screens (from 1536×864): the day's records under the month,
# the right column only for the card. Tablet upright keeps the month over the day list.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w, h in [(1280, 590), (1366, 640), (1440, 770)]:
        p = page(b, w, h)
        p.evaluate("go({scr: 'cal'})"); p.wait_for_timeout(300)
        assert p.locator('.pc-list.pccalfull .pcgrid').count() == 1
        assert p.locator('.pc-list .pccalday').count() == 0
        assert p.locator('.pc-det.pccalright .pccalday .pcdayl').count() == 1
        g = p.locator('.pcgrid').bounding_box(); d = p.locator('.pcdayl').bounding_box()
        assert g['y'] + g['height'] <= h + 1 and d['x'] >= g['x'] + g['width'], (g, d)
        assert d['height'] > h * 0.6, d
        shot(p, f'calpc{w}')
        if w == 1366:
            p.locator('.pcd:has(.cal-count.recorded)').first.click(); p.wait_for_timeout(300)
            n = p.locator('.pcdayl [data-rec]').count(); assert n >= 1, 'day with records lists them on the right'
            if n:
                p.locator('.pcdayl [data-rec]').first.click(); p.wait_for_timeout(300)
                assert p.locator('.pc-det .pccalday').count() == 0 and p.locator('.pc-det [data-back]').count() >= 1
                assert p.locator('.pc-list.pccalfull .pcgrid').count() == 1
                shot(p, 'calpc1366rec')
                p.go_back(); p.wait_for_timeout(300)
                assert p.locator('.pc-det.pccalright .pcdayl').count() == 1, 'back returns to the day'
        p.close()
    # big screen: month squeezed on top, the day's records under it (two columns), the right column only for the card
    for w, h in [(1536, 730), (1920, 950)]:
      p = page(b, w, h); p.evaluate("go({scr: 'cal'})"); p.wait_for_timeout(300)
      assert p.locator('.pc-list.pccalbig .pccalday .pcdayl').count() == 1, w
      g = p.locator('.pcgrid').bounding_box(); d = p.locator('.pcdayl').bounding_box()
      assert d['y'] >= g['y'] + g['height'] and h - d['y'] > 200, (w, g, d)
      shot(p, f'calpcbig{w}'); p.close()
    p = page(b, 1920, 950)
    p.evaluate("go({scr: 'cal'})"); p.wait_for_timeout(300)
    assert p.locator('.pc-list.pccalbig .pccalday .pcdayl').count() == 1 and p.locator('.pccalright').count() == 0
    g = p.locator('.pcgrid').bounding_box(); d = p.locator('.pcdayl').bounding_box()
    assert g['height'] < 400 and d['y'] >= g['y'] + g['height'], (g, d)
    assert p.locator('.pc-det .pc-empty').count() == 1
    p.locator('.pcd:has(.cal-count.recorded)').first.click(); p.wait_for_timeout(300)
    p.locator('.pcdayl [data-rec]').first.click(); p.wait_for_timeout(300)
    assert p.locator('.pc-det [data-back]').count() >= 1 and p.locator('.pc-list.pccalbig .pcdayl').count() == 1
    shot(p, 'calpc1920rec'); p.close()
    p = page(b, 820, 1180)
    p.evaluate("go({scr: 'cal'})"); p.wait_for_timeout(300)
    assert p.locator('.pc-list .pccalday').count() == 1 and p.locator('.pccalright').count() == 0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('calpc passed: month left, day list right on laptops; big screens day list under the month; tablet upright unchanged.')
