# «Kopiuj link» in the card QR sheet (qrcopy.js): copies the same URL as the QR code (?a=<id>). Reuses test_newui.py helpers.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    p.evaluate("window.__clip = ''; navigator.clipboard.writeText = async t => { window.__clip = t; }; go({scr: 'card', ani: D.an[0].id})")
    p.wait_for_timeout(300)
    click(p, '[data-qr]', t=200)
    assert p.locator('.qrsh [data-qrcopy]').count() == 1 and p.locator('.qrsh .qrrow2 [data-qradd]').count() == 1
    click(p, '.qrsh [data-qrcopy]', t=200); shot(p, 'qr_copy')
    clip = p.evaluate("window.__clip")
    assert clip == p.evaluate("qrUrl(anById(st.qr))") and '?a=' in clip, clip
    assert 'Link skopiowany' in p.locator('#toast').inner_text()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('qr copy passed:', clip)
