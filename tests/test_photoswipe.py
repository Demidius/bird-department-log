# photoswipe.js: photo viewer — swipe left / right, arrows and ← → go through the photos of the same card; counter «i / n».
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
SEED = """(() => {
  const r = D.rec.find(x => !x.f.place && anByName(x.bird)), a = anByName(r.bird), gif = c => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="${c}"/></svg>`);
  const add = (t, id, i, c) => { const path = me + '/' + t + i + '.jpg'; D.ph.push({id: t + i, owner_type: t, owner_id: id, path, created_by: me, created_at: new Date(Date.now() - i * 1000).toISOString()}); urls.set(path, gif(c)); urls.set(thumbOf(path), gif(c)); };
  ['#c33', '#3c3', '#33c'].forEach((c, i) => add('record', r.id, i, c)); ['#cc3', '#3cc'].forEach((c, i) => add('bird', a.id, i, c));
  window._r = r.id; window._a = a.id; return 1; })()"""
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    p.evaluate(SEED)
    p.evaluate("go({scr: 'rcard', rec: _r})"); p.wait_for_timeout(250)
    p.locator('[data-open]').first.click(); p.wait_for_timeout(250)
    first = p.evaluate("st.lbx"); assert p.locator('.pscount').inner_text() == '1 / 3'
    swipe = "(dx => { const el = document.querySelector('.lbx .lbimg'), T = (x) => new Touch({identifier: 1, target: el, clientX: x, clientY: 400}); el.dispatchEvent(new TouchEvent('touchstart', {touches: [T(200)], changedTouches: [T(200)], bubbles: true})); el.dispatchEvent(new TouchEvent('touchend', {touches: [], changedTouches: [T(200 + dx)], bubbles: true})); })"
    p.evaluate(swipe + "(-120)"); p.wait_for_timeout(300)
    assert p.locator('.pscount').inner_text() == '2 / 3' and p.evaluate("st.lbx") != first
    shot(p, 'photoswipe')
    p.evaluate(swipe + "(-120)"); p.wait_for_timeout(300); assert p.locator('.pscount').inner_text() == '3 / 3'
    p.evaluate(swipe + "(-120)"); p.wait_for_timeout(300); assert p.locator('.pscount').inner_text() == '3 / 3'  # stops at the end
    p.evaluate(swipe + "(130)"); p.wait_for_timeout(300); assert p.locator('.pscount').inner_text() == '2 / 3'
    p.evaluate(swipe + "(20)"); p.wait_for_timeout(300); assert p.locator('.pscount').inner_text() == '2 / 3'   # too short
    p.keyboard.press('ArrowLeft'); p.wait_for_timeout(300); assert p.evaluate("st.lbx") == first
    assert p.locator('.lbx [data-psdl]').count() == 1
    with p.expect_download() as dl: p.locator('.lbx [data-psdl]').click()
    fn = dl.value.suggested_filename; assert fn.startswith('ZooJournal-') and fn.endswith('.jpg'), fn
    # animal card viewer (st.ph)
    p.evaluate("st.lbx = ''; go({scr: 'card', ani: _a})"); p.wait_for_timeout(250)
    n = p.evaluate("photosFor('an', _a).length"); assert n >= 2, n
    p.evaluate("st.ph = 0; render()"); p.wait_for_timeout(250)
    assert p.locator('.pscount').inner_text() == f'1 / {n}'
    p.evaluate(swipe + "(-120)"); p.wait_for_timeout(300); assert p.evaluate("st.ph") == 1 and p.locator('.pscount').inner_text() == f'2 / {n}'
    p.locator('[data-psgo="-1"]').dispatch_event('click'); p.wait_for_timeout(300); assert p.evaluate("st.ph") == 0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('photoswipe passed: download, record photos by swipe / keys, ends stop, short swipe ignored, card photos, arrows.')
