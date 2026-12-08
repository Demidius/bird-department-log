# anprint.js: the animal card journal filtered by group (chips with counts, expected events too), the PDF button in the top bar →
# window (groups start as the filter, photos) → preview of the card document with only the chosen groups. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 1280, 800)
    aid = p.evaluate("""(async () => { const a = D.an.find(x => x.status !== 'out' && !x.grp);
      await addRecord('obs', a.name, a.species_id, {k: 'injury', what: [0]}, 'rana', Date.now() - 3 * DAY);
      await addRecord('obs', a.name, a.species_id, {k: 'obs', beh: [0]}, 'spokojny', Date.now() - 2 * DAY);
      await addRecord('obs', a.name, a.species_id, {k: 'env', what: [1]}, 'czyszczenie', Date.now() - DAY); return a.id; })()""")
    p.evaluate("id => go({scr: 'card', ani: id})", aid); p.wait_for_timeout(300)
    total = p.evaluate("id => recsOf(anById(id)).length", aid)
    assert p.locator('.anf [data-anf]').count() >= 4, p.locator('.anf [data-anf]').count()
    click(p, '.anf [data-anf=health]')
    rows = p.evaluate("[...document.querySelectorAll('.cardscr .stack .bl-rec:not(.guessrow)')].map(x => x.className)")
    assert rows and all('g-health' in c for c in rows), rows
    assert f'/ {total}' in p.inner_text('.cardscr'), 'count shows filtered / all'
    shot(p, 'anf_health')
    click(p, '.anf [data-anf=obs]'); rows = p.evaluate("[...document.querySelectorAll('.cardscr .stack .bl-rec:not(.guessrow)')].map(x => x.className)")
    assert any('g-obs' in c for c in rows) and all(('g-obs' in c or 'g-health' in c) for c in rows), rows
    # print: the window starts with the journal filter
    assert p.locator('.topbar [data-anpdf]').count() == 1
    click(p, '[data-anpdf]'); assert p.locator('[data-anpg=health][aria-pressed=true]').count() == 1
    click(p, '[data-anpg=obs]'); shot(p, 'anp_window')
    click(p, '[data-anpmake]', t=1200)
    doc = p.inner_text('.repdoc')
    assert 'karta zwierzęcia' in doc.lower() and 'rana' in doc and 'spokojny' not in doc and 'czyszczenie' not in doc, doc[:600]
    shot(p, 'anp_preview')
    click(p, '[data-repclose]')
    # whole card: everything, facts from the card
    click(p, '.anf [data-anf=all]'); click(p, '[data-anpdf]'); click(p, '[data-anpmake]', t=1200)
    doc = p.inner_text('.repdoc')
    assert all(x in doc for x in ('rana', 'spokojny', 'czyszczenie', 'Płeć', 'Woliera')), doc[:600]
    p.go_back(); p.wait_for_timeout(300); assert p.locator('.repdoc').count() == 0 and p.evaluate("st.scr") == 'card'
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('animal card filter and PDF passed.')
