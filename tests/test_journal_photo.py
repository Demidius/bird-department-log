# Journal: a framed (zoomed) photo in the record badge stays inside the badge — the clipping wrapper .phw, the corner kind icon stays visible;
# a record of an animal with its own card photo (its avatar) shows that photo, not the species photo.
import pathlib, sys, base64
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    p.evaluate("""(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#c63'; x.fillRect(0,0,900,600); const u = c.toDataURL('image/jpeg');
      for (const s of D.sp.values()) { s.info = Object.assign({}, s.info, {photo: {src: u, thumb: u, pos: {x: 30, y: 40, z: 2.5}}}); } render(); })()""")
    click(p, '[data-scr=logs]'); p.wait_for_timeout(600)
    rows = p.evaluate("[...document.querySelectorAll('.bl-rec > .bl-badge')].slice(0,6).map(b => { const w = b.querySelector('.phw'), r = (w || b).getBoundingClientRect(), i = b.querySelector('img'); return [b.className, r.width|0, i && i.style.transform, !!w && getComputedStyle(w).overflow]; })")
    assert rows and all(r[1] == 54 and r[2] == 'scale(2.5)' and r[3] == 'hidden' for r in rows), rows
    assert p.locator('.bl-rec .bl-badge.phb > .kb svg').count() == len(rows)
    shot(p, 'journal_photo_zoom')
    # the animal's avatar wins over the species photo
    rid = p.evaluate("""(() => { const r = D.rec.find(x => anByName(x.bird)), a = anByName(r.bird), path = 'own/' + crypto.randomUUID() + '.jpg';
      D.ph.push({id: crypto.randomUUID(), owner_type: 'bird', owner_id: a.id, path, created_at: new Date().toISOString()}); urls.set(thumbOf(path), 'data:image/gif;base64,R0lGODlhAQABAAAAACw='); render(); return r.id; })()""")
    src = p.evaluate("id => document.querySelector(`[data-rec='${id}'] .phw img`).getAttribute('src')", rid)
    assert src.startswith('data:image/gif'), src[:40]
    # a form open over a scrolled journal: re-renders do not move the journal (no scroll anchoring drift — ux4 8)
    p.evaluate("""(async () => { const a = D.an[3]; for (let i = 0; i < 30; i++) await addRecord('obs', a.name, a.species_id, {}, 'x' + i, Date.now() - i * 36e5); render(); })()"""); p.wait_for_timeout(600)
    p.evaluate("document.querySelector('.app .scroll').scrollTop = 600"); p.wait_for_timeout(200)
    y0 = p.evaluate("document.querySelector('.app .scroll').scrollTop")
    p.evaluate("newAdd({step: 'form', kind: 'proc', target: 'animal', ani: D.an[1].id, from: 'direct'}); render()"); p.wait_for_timeout(300)
    for i in range(3): p.locator('.bl-sheet [data-fv=res]').nth(i).click(); p.wait_for_timeout(250)
    assert p.evaluate("document.querySelector('.app .scroll').scrollTop") == y0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('journal photo passed: a zoomed frame stays inside the badge.')
