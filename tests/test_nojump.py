# A tap inside a long sheet must not move it (frames.js frames the form right after render() and puts the scroll back):
# choosing a parent at the bottom of «Edycja karty zwierzęcia» kept jumping up (owner, 20.12.2026).
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a0 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp && D.an.filter(x => x.species_id === a.species_id && !x.grp).length > 2).id")
    p.evaluate("id => go({scr: 'card', ani: id})", a0); p.wait_for_timeout(300)
    p.locator('[data-edform=an]').first.click(); p.wait_for_timeout(500)
    p.evaluate("() => { const s = document.querySelector('.bl-sheet .shbody'); s.scrollTop = s.scrollHeight; }"); p.wait_for_timeout(200)
    y0 = p.evaluate("document.querySelector('[data-epar]').getBoundingClientRect().top")
    for i in range(2):
        p.locator('[data-epar]').nth(i).click(); p.wait_for_timeout(300)
        y = p.evaluate("document.querySelector('[data-epar]').getBoundingClientRect().top"); assert abs(y - y0) < 2, (y0, y)
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK no jump')
