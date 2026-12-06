# ux4.js: computer / tablet «Now» — the 1–5 score buttons to the right of the text (2 rows of 3) from a 500px list column. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w, h, side in ((1180, 820, True), (1360, 820, True), (820, 1180, True), (1000, 700, False)):
        p = page(b, w, h); click(p, '.pc-rail [data-scr=now]')
        r = p.evaluate("(() => { const t = document.querySelector('.bl-task:has(.bl-score)'); const s = t.querySelector('.acts').getBoundingClientRect(), x = t.querySelector('.tt').getBoundingClientRect(); return s.left >= x.right - 1; })()")
        assert r == side, (w, r)
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('ux4 passed: score buttons to the right of the text on computer / tablet.')
