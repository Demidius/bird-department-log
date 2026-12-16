# views.js noteParts: a record saved for several animals with an individual note shows the common and the own part apart
# (journal row: two lines, the own one marked; record card: «Indywidualnie» block).
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 900)
    p.evaluate("""() => { const an = D.an.filter(a => a.status !== 'out' && !a.grp).slice(0, 3), me = __mock.users[0].id, m = crypto.randomUUID(), at = new Date().toISOString();
      window.NP = [0, 1, 2].map(() => crypto.randomUUID()); window.SOLO = crypto.randomUUID();
      an.forEach((a, i) => __mock.db.records.push({id: NP[i], type: 'obs', bird: a.name, species_id: a.species_id, f: {k: 'proc', multiId: m}, note: i === 1 ? '2 z 3 załatwiły się w kąpieli\\nBrak kału' : '2 z 3 załatwiły się w kąpieli', event_at: at, created_by: me, created_at: at}));
      __mock.db.records.push({id: SOLO, type: 'obs', bird: an[0].name, species_id: an[0].species_id, f: {k: 'obs'}, note: 'linia 1\\nlinia 2', event_at: at, created_by: me, created_at: at});
      return LOAD.records().then(() => { go({scr: 'logs'}); }); }""")
    p.wait_for_timeout(400)
    parts = p.evaluate("[noteParts(D.rec.find(r => r.id === NP[1])), noteParts(D.rec.find(r => r.id === NP[0])), noteParts(D.rec.find(r => r.id === SOLO))]")
    assert parts[0] == {'common': '2 z 3 załatwiły się w kąpieli', 'own': 'Brak kału'}, parts
    assert parts[1]['own'] == '' and parts[2] == {'common': 'linia 1\nlinia 2', 'own': ''}, parts
    np1, solo = p.evaluate('NP[1]'), p.evaluate('SOLO')
    row = p.locator(f'[data-rec="{np1}"]').first
    assert row.locator('.nt').count() == 2 and row.locator('.nt.own').inner_text().strip() == 'Brak kału'
    row.scroll_into_view_if_needed(); shot(p, 'noteparts-log')
    # the solo note keeps its line break
    assert p.locator(f'[data-rec="{solo}"] .nt').evaluate("e => getComputedStyle(e).whiteSpace") == 'pre-line'
    row.click(); p.wait_for_timeout(300)
    assert p.locator('.rnote').count() == 2 and 'indywidualnie' in p.locator('.rnote.own').inner_text().lower() and 'Brak kału' in p.locator('.rnote.own').inner_text()
    shot(p, 'noteparts-card')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('noteparts passed: common and own note apart in the journal row and the record card; a plain note keeps its line breaks.')
