# frame.js: card photos open whole (viewer without black backing, tap beside closes); «Frame» for the species photo
# (species.info.photo.pos) and for department photos (photos.pos), applied wherever the photo is shown. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    sid = p.evaluate("""(() => { const mk = (a, c) => { const cv = document.createElement('canvas'); cv.width = 800; cv.height = 400; const g = cv.getContext('2d');
      g.fillStyle = a; g.fillRect(0, 0, 400, 400); g.fillStyle = c; g.fillRect(400, 0, 400, 400); return cv.toDataURL('image/png'); };
      const u = mk('#2a6', '#c42'), s = [...D.sp.values()][0], dbs = __mock.db.species.find(x => x.id === s.id);
      s.info = Object.assign({}, s.info, {photo: {src: u, thumb: u, credit: 'Test'}}); dbs.info = Object.assign({}, dbs.info || {}, {photo: {src: u, thumb: u, credit: 'Test'}});
      // a department photo on an animal card
      const a = D.an.find(x => !x.grp && x.species_id !== s.id), v = mk('#36c', '#fc3'), path = me + '/test.jpg', row = {id: 'ph-test', owner_type: 'bird', owner_id: a.id, path, created_by: me, created_at: new Date().toISOString()};
      __mock.db.photos.push(row); D.ph.push(Object.assign({}, row)); urls.set(path, v); urls.set(path.replace(/\\.jpg$/, '_t.jpg'), v); window._aid = a.id; return s.id; })()""")
    p.evaluate(f"go({{scr: 'scard', sp: '{sid}'}})"); p.wait_for_timeout(250); shot(p, 'fr_card')
    print("species photo button + crop:", p.locator('.sphimg[data-ph]').count(), p.locator('.sphero [data-frt=sp]').count())
    click(p, '.sphimg', t=300); print("species photo opens whole:", p.locator('.lbx .lbimg img').count(), "| crop in viewer:", p.locator('.lbx .lbframe').count()); shot(p, 'fr_full')
    p.mouse.click(30, 120); p.wait_for_timeout(200); print("tap beside closes:", p.locator('.lbx').count())
    click(p, '.sphero [data-frt=sp]', t=300); shot(p, 'fr_sheet')
    box = p.locator('#frbox').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    p.mouse.move(cx, cy); p.mouse.down(); p.mouse.move(cx - 30, cy, steps=6); p.mouse.up(); p.wait_for_timeout(100)
    p.locator('[data-frz]').evaluate("i => { i.value = '1.8'; i.dispatchEvent(new Event('input', {bubbles: true})); }")
    click(p, '[data-frsave]', t=500)
    print("species saved:", p.evaluate(f"JSON.stringify(__mock.db.species.find(x => x.id === '{sid}').info.photo.pos)"), "| src kept:", p.evaluate(f"!!__mock.db.species.find(x => x.id === '{sid}').info.photo.src"))
    print("species photo framed:", 'scale(1.8)' in (p.evaluate("document.querySelector('.sphimg img').getAttribute('style')") or ''))
    # animal card: the round photo opens; frame from the viewer is saved in photos.pos and used in the avatar and tiles
    p.evaluate("go({scr: 'card', ani: window._aid})"); p.wait_for_timeout(300); shot(p, 'fr_animal')
    print("round photo clickable:", p.locator('.ahero .frzoom').count())
    click(p, '.ahero .frzoom', t=300); print("viewer:", p.locator('#frl .frview img').count(), "| crop:", p.locator('#frl .frview .lbframe').count()); shot(p, 'fr_animal_view')
    click(p, '#frl .lbframe', t=300); print("frame window square:", p.evaluate("(() => { const b = document.getElementById('frbox').getBoundingClientRect(); return Math.round(b.width) === Math.round(b.height); })()"))
    p.locator('[data-frz]').evaluate("i => { i.value = '2'; i.dispatchEvent(new Event('input', {bubbles: true})); }"); click(p, '[data-frsave]', t=500)
    print("photo saved:", p.evaluate("JSON.stringify(__mock.db.photos.find(x => x.id === 'ph-test').pos)"), "| avatar framed:", 'scale(2)' in (p.evaluate("document.querySelector('.ahero .bl-av img').getAttribute('style')") or ''))
    p.go_back(); p.wait_for_timeout(200); print("back closes viewer:", p.locator('#frl .frview').count(), p.evaluate("st.scr"))
    # staff can frame department photos; viewer cannot
    p.evaluate("__mock.db.profiles[0].role = 'viewer'; myProfile.role = 'viewer'; render()"); p.wait_for_timeout(100)
    click(p, '.ahero .frzoom', t=300); print("viewer role crop button:", p.locator('#frl .lbframe').count())
    print("ERRORS:", [e for e in errors if 'fetching the script' not in e])
    b.close()
