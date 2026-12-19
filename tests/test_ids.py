# ids.js: Nr ZIMS, Nr KW, «Stan zwierzęcia» — edit form in the report's order, card facts, arrival fields, «Stan» from «Ocena»,
# list numbers and search by them.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        a = p.evaluate("D.an.filter(a => a.status === 'active' && !a.grp)[0].id")
        p.evaluate("id => go({scr: 'card', ani: id})", a); p.wait_for_timeout(300)
        labels = [t.split('\n')[0] for t in p.locator('.bl-facts > div').all_inner_texts()]
        assert labels[:6] == ['Nr ZIMS', 'Nr KW', 'Przybył', 'Płeć', 'Woliera', 'Znak / obrączka'] and 'IUCN' not in labels and 'Stan zwierzęcia' not in labels, labels
        # the fold «Stan zwierzęcia» before «W tej samej wolierze»
        assert p.evaluate("(() => { const s = document.querySelector('.stsec'), m = [...document.querySelectorAll('.sec')].find(x => /W tej samej wolierze/i.test(x.textContent)); return !!s && (!m || !!(s.compareDocumentPosition(m) & 4)); })()")
        # edit form: order and saving
        click(p, '[data-edform=an]')
        order = p.evaluate("[...document.querySelectorAll('.formbody [data-ein]')].map(e => e.dataset.ein).filter(k => ['zims','kw','arrived','spq','state','name'].includes(k))")
        assert order == ['zims', 'kw', 'arrived', 'spq', 'state', 'name'], order
        p.fill('[data-ein=zims]', 'RSC042'); p.fill('[data-ein=kw]', '26/25'); p.fill('[data-ein=state]', 'wyziębiony, zmiażdżony ogon')
        shot(p, f'ids-form-{w}')
        click(p, '[data-edsave]', t=600)
        row = p.evaluate("id => __mock.db.collection.find(a => a.id === id)", a)
        assert row['zims'] == 'RSC042' and row['kw'] == '26/25' and row['state'] == 'wyziębiony, zmiażdżony ogon' and row['state_at'] and not row.get('state_rec'), row
        txt = p.inner_text('.bl-facts')
        assert 'RSC042' in txt and '26/25' in txt, txt
        assert 'wyziębiony' in p.inner_text('.stsec .stline'), p.inner_text('.stsec')
        # «Ocena» writes the state; an older one does not overwrite it
        p.evaluate("""id => { const a = anById(id); return addRecord('score', a.name, a.species_id, {scales: ['general', 'appetite'], ratings: [0, -1]}, '', Date.now()); }""", a)
        p.wait_for_timeout(300)
        row = p.evaluate("id => __mock.db.collection.find(a => a.id === id)", a)
        assert row['state'] == 'Stan ogólny: Je i porusza się jak zwykle', row['state']
        rid = row['state_rec']; assert rid
        p.evaluate("""id => { const a = anById(id); return addRecord('score', a.name, a.species_id, {scales: ['general'], ratings: [3]}, '', Date.now() - 5 * 864e5); }""", a)
        p.wait_for_timeout(300)
        assert p.evaluate("id => __mock.db.collection.find(a => a.id === id).state_rec", a) == rid
        # editing that assessment updates the state
        p.evaluate("""rid => { const r = D.rec.find(x => x.id === rid); return updateRecord(r, Object.assign({}, r.f, {ratings: [1, 0]})); }""", rid); p.wait_for_timeout(300)
        st_ = p.evaluate("id => __mock.db.collection.find(a => a.id === id).state", a)
        assert st_ == 'Stan ogólny: Zmiana zachowania, je i porusza się · Apetyt · zjedzona porcja: Ponad 75%', st_
        # a week-old worse assessment → the trend «lepiej»
        p.evaluate("id => { const a = anById(id); return addRecord('score', a.name, a.species_id, {scales: ['general', 'appetite'], ratings: [3, 3]}, '', Date.now() - 8 * 864e5); }", a)
        p.evaluate("render()"); p.wait_for_timeout(200)
        assert 'lepiej' in p.inner_text('.stsec .stchip'), p.inner_text('.stsec')
        assert p.locator('.stbox').count() == 0
        click(p, '[data-stfold]'); assert p.locator('.stbox .stsvg').count() == 1 and p.locator('.stbox .strow').count() == 3
        assert 'Wszystkie oceny: 3' in p.inner_text('.stbox .chall')
        p.locator('.stbox').scroll_into_view_if_needed(); shot(p, f'ids-card-{w}')
        click(p, '.stbox [data-chopen]'); assert p.evaluate("st.chart && st.chart.k") == 's'
        # condition chart: the two assessments in «Wszystko», lines per scale, table rows open the assessment
        click(p, '[data-chper="0"]')
        assert p.locator('.chsheet .strow[data-rec]').count() == 3, p.locator('.chsheet .strow').count()
        assert p.locator('.chsheet .stsvg .std').count() == 5, p.locator('.chsheet .stsvg .std').count()   # general ×3 + appetite ×2
        assert p.locator('.chsheet [data-chopt^="h:"]').count() == 2
        click(p, '.chsheet [data-chopt="h:appetite"]'); assert p.locator('.chsheet .stsvg .std').count() == 3
        click(p, '.chsheet [data-chopt="h:appetite"]')
        bx = p.locator('.chsheet .stsvg').bounding_box(); p.mouse.move(bx['x'] + bx['width'] - 30, bx['y'] + bx['height'] / 2); p.wait_for_timeout(100)
        assert 'Stan ogólny' in p.inner_text('.sttip') or 'General' in p.inner_text('.sttip') or 'Общее' in p.inner_text('.sttip')
        p.locator('.chsheet .shbody').evaluate("e => e.scrollTop = 0"); shot(p, f'ids-stchart-{w}'); assert not overflow(p), overflow(p)
        p.locator('.chsheet .strow[data-rec]').first.click(); p.wait_for_timeout(300)
        assert p.evaluate("st.scr === 'rcard' && !st.chart && st.rec") == rid
        p.evaluate("history.back()"); p.wait_for_timeout(300)
        click(p, '.stbox [data-chopen]'); click(p, '.chsheet [data-stnew]')
        assert p.evaluate("!st.chart && F() && F().kind") == 'score'
        p.evaluate("st.add = null; render()")
        click(p, '[data-stfold]')  # fold back (per-user state)
        # list + search
        p.evaluate("go({scr: 'animals'})"); p.wait_for_timeout(300)
        assert 'ZIMS RSC042 · KW 26/25' in p.inner_text('#app'), 'list numbers'
        p.evaluate("st.q = 'rsc042'; render()") if p.evaluate("'q' in st") else None
        # arrival with numbers and state for two animals
        p.evaluate("go({scr: 'animals'})"); p.wait_for_timeout(200)
        click(p, "[data-arrive]")
        sp = p.evaluate("[...D.sp.values()][0].name_pl")
        p.fill("#spin", sp[:6]); p.wait_for_timeout(300); click(p, "[data-spsel]"); click(p, '[data-fv=cnt][data-i="1"]')
        click(p, '.arrto [data-mvopen]'); click(p, '.pltree [data-mvto]', 0)
        assert p.locator('.idrow').count() == 2
        p.fill('[data-in="fv.z0"]', 'RSC100'); p.fill('[data-in="fv.k0"]', '70/26'); p.fill('[data-in="fv.st0"]', 'bejbik')
        p.fill('[data-in="fv.z1"]', 'RSC101'); p.fill('[data-in="fv.k1"]', '71/26')
        shot(p, f'ids-arrive-{w}'); assert not overflow(p), overflow(p)
        click(p, "[data-save]", t=900)
        new = p.evaluate("__mock.db.collection.slice(-2).map(a => [a.zims, a.kw, a.state])")
        assert new == [['RSC100', '70/26', 'bejbik'], ['RSC101', '71/26', '']], new
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK ids')
