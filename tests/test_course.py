# course.js: «Przebieg» tiles in the «Stan zwierzęcia» fold (reason required, journal record), the hint «pogarsza się mimo leczenia»,
# marks on the condition chart and in its table, the list badge, «Podsumowanie do decyzji».
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        a = p.evaluate("D.an.filter(a => a.status === 'active' && !a.grp)[0].id")
        # worse over 12 days while treated
        p.evaluate("""id => { const a = anById(id), me0 = me, d = 864e5, now = Date.now();
          const push = (type, f, at, note) => __mock.db.records.push({id: crypto.randomUUID(), department: a.department || 'ptaszarnia', type, species_id: a.species_id, bird: a.name, event_at: new Date(at).toISOString(), f, note: note || '', created_by: me0, created_at: new Date(at).toISOString()});
          push('tstart', {drug: 'Meloksykam', dose: '0,2 ml', route: 0, days: 30}, now - 13 * d);
          [[12, [0, 0]], [8, [1, 1]], [4, [2, 1]], [1, [2, 2]]].forEach(([g, r]) => push('obs', {k: 'score', scales: ['general', 'appetite'], ratings: r}, now - g * d));
          for (let i = 0; i < 6; i++) push('tdose', {drug: 'Meloksykam', dose: '0,2 ml'}, now - (12 - i * 2) * d);
          return LOAD.records(); }""", a)
        p.evaluate("id => go({scr: 'card', ani: id})", a); p.wait_for_timeout(300)
        if p.locator('.stbox').count() == 0: click(p, '[data-stfold]')
        assert p.locator('.crst').count() == 0 and p.locator('.crsadd').count() == 1   # hidden behind «Oznacz przebieg»
        click(p, '.crsadd'); assert p.locator('.crst').count() == 5
        click(p, '.crsclose'); assert p.locator('.crst').count() == 0
        assert p.locator('.crshint').count() == 1 and 'Meloksykam' in p.inner_text('.crshint'), p.inner_text('.crsbox')
        shot(p, f'course-hint-{w}')
        # the hint opens «Brak poprawy mimo leczenia» with the facts as the reason
        click(p, '.crshint [data-crs]')
        assert p.locator('.crspanel').count() == 1 and 'Meloksykam' in p.input_value('#crsnote')
        p.fill('#crsnote', 'Po 12 dniach leczenia nie je samodzielnie'); click(p, '[data-crssave]', t=500)
        rec = p.evaluate("id => { const a = anById(id); return D.rec.filter(r => r.k === 'course' && r.bird === a.name).map(r => [r.f.c, r.note]); }", a)
        assert rec == [['noeffect', 'Po 12 dniach leczenia nie je samodzielnie']], rec
        assert p.locator('.crst').count() == 0 and 'Brak poprawy' in p.inner_text('.crscur') and p.locator('.crshint').count() == 0
        assert 'Po 12 dniach' in p.inner_text('.crssince')
        shot(p, f'course-on-{w}')
        # folded line shows the mark
        click(p, '[data-stfold]'); assert 'Brak poprawy mimo leczenia' in p.inner_text('.stsec .stcrs'); click(p, '[data-stfold]')
        # change to «Obserwacja — decyzja», then the sheet: marks on the chart and in the table, the summary
        click(p, '.crscur [data-crsopen]'); assert p.locator('.crst.on').count() == 1
        click(p, '[data-crs=decide]'); p.fill('#crsnote', 'Decyzja po konsultacji z lekarzem'); click(p, '[data-crssave]', t=500)
        click(p, '.stbox [data-chopen]')
        assert p.locator('.crsnow').count() == 1 and 'decyzja' in p.inner_text('.crsnow').lower()
        assert p.locator('.chsheet .stsvg line[stroke-dasharray="4 3"]').count() == 2, p.locator('.chsheet .stsvg line[stroke-dasharray]').count()
        assert p.locator('.chsheet .crsrow').count() == 2
        p.locator('.chsheet .shbody').evaluate("e => e.scrollTop = 0"); shot(p, f'course-sheet-{w}'); assert not overflow(p), overflow(p)
        click(p, '[data-crsdoc]', t=800)
        assert p.evaluate("!!st.rep && !st.chart")
        doc = p.inner_text('.repdoc')
        for t in ['Podsumowanie stanu do decyzji', 'Brak poprawy mimo leczenia', 'Po 12 dniach leczenia', 'Obserwacja — decyzja', 'Meloksykam', 'Stan — oceny (4)']:
            assert t.lower() in doc.lower(), (t, doc[:600])
        shot(p, f'course-doc-{w}')
        click(p, '[data-repclose]')
        # list badge
        p.evaluate("go({scr: 'animals'})"); p.wait_for_timeout(300)
        assert p.locator(f'[data-ani="{a}"] .crsb').count() == 1, 'badge'
        # take it off
        p.evaluate("id => go({scr: 'card', ani: id})", a); p.wait_for_timeout(300)
        # without a reason
        click(p, '.crscur [data-crsopen]'); click(p, '[data-crs=stable]'); click(p, '[data-crssave]', t=500)
        assert 'Stabilny' in p.inner_text('.crscur')
        click(p, '.crscur [data-crsopen]'); click(p, '[data-crs=stable]'); click(p, '[data-crsclear]', t=500)
        assert p.locator('.crscur').count() == 0 and p.locator('.crsadd').count() == 1
        assert p.evaluate("id => { const a = anById(id); return D.rec.filter(r => r.k === 'course' && r.bird === a.name).length; }", a) == 4
        click(p, '[data-stfold]')
        # viewer: no tiles when nothing is marked
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK course')
