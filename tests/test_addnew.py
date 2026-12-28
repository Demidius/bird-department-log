# addnew.js: Add menu → «Add new» → new animal / enclosure / species / drug open their forms; «Back» and the phone back button return to the first list.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    # The mobile add button sits in the middle of the bar and turns into a close button in place.
    for width in (320, 448, 390):
        p.set_viewport_size({"width": width, "height": 844})
        nav = p.locator('.bl-nav').bounding_box()
        fab = p.locator('.bl-nav [data-fab]').bounding_box()
        for axis, size in (('x', 'width'), ('y', 'height')):
            assert abs(fab[axis] + fab[size] / 2 - nav[axis] - nav[size] / 2) <= 1, (nav, fab)
    # In screen coordinates the chevron tip should be above both ends.
    assert p.locator('.bl-nav [data-fab] svg path').evaluate('''path => {
        const at = f => path.getPointAtLength(f * path.getTotalLength()).matrixTransform(path.getScreenCTM());
        const left = at(0), tip = at(0.5), right = at(1);
        return left.x < tip.x && tip.x < right.x && tip.y < Math.min(left.y, right.y);
    }''')
    click(p, '[data-fab]'); assert p.locator('[data-addnew=open]').count() == 1
    close = p.locator('.dialx').bounding_box()
    assert all(abs(close[k] - fab[k]) <= 1 for k in fab), (fab, close)
    shot(p, 'addnew_menu')
    click(p, '[data-addnew=open]'); assert p.locator('.dial [data-addnew]').count() == 5
    assert [p.locator('.dial [data-addnew]').nth(i).get_attribute('data-addnew') for i in range(5)] == ['back', 'animal', 'place', 'species', 'drug']
    shot(p, 'addnew_list')
    click(p, '[data-addnew=back]'); assert p.locator('[data-addnew=open]').count() == 1
    click(p, '[data-addnew=open]'); p.go_back(); p.wait_for_timeout(300)
    assert p.evaluate("st.add && st.add.step") == 'menu', p.evaluate("st.add && st.add.step")
    click(p, '[data-addnew=open]'); click(p, '[data-addnew=animal]')
    assert p.evaluate("st.add && st.add.kind") == 'arrive'; p.evaluate("st.add = null; render()")
    for k, ek in (('place', 'pl'), ('species', 'sp')):
        click(p, '[data-fab]'); click(p, '[data-addnew=open]'); click(p, f'[data-addnew={k}]')
        assert p.evaluate("st.ed && [st.ed.k, st.ed.isNew]") == [ek, True], p.evaluate("st.ed && [st.ed.k, st.ed.isNew]")
        p.evaluate("st.ed = null; render()")
    click(p, '[data-fab]'); click(p, '[data-addnew=open]'); click(p, '[data-addnew=drug]')
    assert p.evaluate("st.scr") == 'drugs' and p.evaluate("!!st.dform")
    shot(p, 'addnew_drug')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('add new passed: menu item, second list, back, animal / place / species / drug forms.')
