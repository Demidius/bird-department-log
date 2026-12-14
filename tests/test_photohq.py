# photohq.js: «Document / X-ray» button next to photo buttons — kept up to 3200 px (ordinary 1600), form keeps both kinds.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
PICK = """(async sel => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; const x = c.getContext('2d'); x.fillStyle = '#ddd'; x.fillRect(0, 0, 4000, 3000); x.fillStyle = '#123'; x.font = '60px sans-serif'; for (let i = 0; i < 40; i++) x.fillText('RTG ' + i, 100, 70 * i + 80);
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)), dt = new DataTransfer(); dt.items.add(new File([b], 'scan.jpg', {type: 'image/jpeg'}));
  const inp = document.querySelector(sel); inp.files = dt.files; inp.dispatchEvent(new Event('change', {bubbles: true})); })"""
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 844)
        aid = p.evaluate("(() => { const a = D.an.find(x => x.status === 'active') || D.an[0]; go({scr: 'card', ani: a.id}); return a.id; })()"); p.wait_for_timeout(300)
        assert p.locator('label.hqadd input[data-hq]').count() >= 1
        shot(p, f'photohq-card-{w}')
        n0 = p.evaluate("D.ph.length")
        p.evaluate(PICK, "label.hqadd input[data-upload]"); p.wait_for_function(f"D.ph.length > {n0}", timeout=15000)
        assert p.evaluate("D.ph[D.ph.length - 1].width") == 3200, p.evaluate("D.ph[D.ph.length - 1]")
        p.wait_for_timeout(400)
        p.evaluate(PICK, "label.secadd:not(.hqadd) input[data-upload]"); p.wait_for_function(f"D.ph.length > {n0 + 1}", timeout=15000)
        assert p.evaluate("D.ph[D.ph.length - 1].width") == 1600
        # record form: both buttons, both kinds kept together
        p.evaluate("newAdd({step: 'form', kind: 'proc', target: 'animal', ani: D.an[1].id, from: 'direct'}); render()"); p.wait_for_timeout(300)
        assert p.locator('label.hqform input[data-fphoto][data-hq]').count() == 1
        p.evaluate(PICK, "label.bl-btn:not(.hqform) > input[data-fphoto]"); p.wait_for_timeout(300)
        p.evaluate(PICK, "label.hqform input[data-fphoto]"); p.wait_for_timeout(300)
        assert p.evaluate("[st.add.files.length, st.add.files.filter(f => f._hq).length]") == [2, 1]
        assert p.locator('label.hqform').inner_text().strip().endswith(': 1')
        shot(p, f'photohq-form-{w}')
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('photohq passed: X-ray button on cards and forms, 3200 px vs 1600 px, form keeps both kinds.')
