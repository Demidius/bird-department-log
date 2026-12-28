# research.js «Badania»: nothing on a card without a study; a new study from day 15 with a food (g per ml, photo); several feedings and weights
# in one save (a weight is not needed every time); day table, three charts, PDF; editing, finishing, removing; weights in «Wykres masy»; phone and PC.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
import struct, zlib
def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
PNG = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', 8, 8, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress((b'\0' + b'\xc0\x90\x50' * 8) * 8)) + chunk(b'IEND', b'')
def rs(p, c, v=None, i=0, t=250): p.locator(f'[data-rs="{c}"]' + (f'[data-v="{v}"]' if v is not None else '')).nth(i).click(); p.wait_for_timeout(t)

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b); p.set_default_timeout(6000)
    p.on("console", lambda m: "photo" in m.text and print(m.text))
    ids = p.evaluate("D.an.filter(a => a.status !== 'out' && !a.grp).slice(0, 2).map(a => a.id)"); a1, a2 = ids
    p.evaluate("id => { anById(id).born = ymd(Date.now() - 17 * DAY); }", a1)
    p.evaluate("id => go({scr: 'card', ani: id})", a1); assert p.locator('[data-rs="fold"]').count() == 0  # no study → nothing
    p.evaluate("go({scr: 'more'})"); click(p, '[data-scr=studies]'); shot(p, 'r1_empty'); was = overflow(p); assert not was, was
    rs(p, 'new'); rs(p, 'save'); assert p.inner_text('#ferr')
    p.fill('#rsname', 'Odkarmianie koronka'); p.fill('#rsnote', 'Sprawdzamy przyrost masy')
    p.fill('#rsq', p.evaluate("id => spName(spBy(anById(id).species_id))", a1)); p.wait_for_timeout(350); rs(p, 'aniadd', a1); assert p.locator('#rsq').count() == 0  # one study — one chick
    d1 = p.evaluate("ymd(Date.now() - 3 * DAY)"); p.fill('#rsad0', d1); p.wait_for_timeout(350); assert p.inner_text('.rslife') == '15' and p.locator('#rsan0').count() == 0  # counted from hatching, the hatching day is day 1
    p.fill('#rsfn0', 'Mieszanka A'); p.fill('#rsfg0', '10,5'); p.fill('#rsfw0', '30'); p.fill('#rsfo0', 'Ciepła, 38 °C')
    p.set_input_files('[data-rsfile="0"]', {'name': 'a.png', 'mimeType': 'image/png', 'buffer': PNG}); p.wait_for_timeout(200)
    assert not overflow(p), overflow(p); shot(p, 'r2_form')
    p.evaluate("history.back()"); p.wait_for_timeout(250); assert p.locator('.cfbox').count() == 1; click(p, '.cfbox [data-cf=no]'); assert p.input_value('#rsname') == 'Odkarmianie koronka'  # «back» asks first
    rs(p, 'save', t=300); p.wait_for_function("!st.rsf", timeout=8000); p.wait_for_timeout(300)
    db = p.evaluate("({s: __mock.db.studies, f: __mock.db.study_foods, a: __mock.db.study_animals, ph: __mock.db.photos.filter(x => x.owner_type === 'study_food')})")
    assert len(db['s']) == 1 and db['f'][0]['dry_g'] == 10.5 and db['f'][0]['water_ml'] == 30 and db['a'][0]['day1_no'] == 15 and len(db['ph']) == 1, db
    assert p.locator('.rs-tile').count() == 8
    rs(p, 'page', 'overview')
    assert '10,5 g na 30 ml wody' in p.inner_text('.rsfood')
    # several values at once; the time is required, the weight is not
    rs(p, 'add'); k = p.evaluate("Object.keys(st.rse.rows)[0]")
    def row(i, d, t, g, w):
        p.evaluate("([k, i, d]) => { st.rse.rows[k][i].date = d; render(); }", [k, i, d]); p.fill(f'#rst{k}{i}', t); p.fill(f'#rsg{k}{i}', g); p.fill(f'#rsw{k}{i}', w)
    D = p.evaluate("[3, 2, 1].map(n => ymd(Date.now() - n * DAY))")
    data = [(D[0], '07:00', '10', '120'), (D[0], '12:00', '12,5', ''), (D[1], '07:00', '14', '126'), (D[1], '15:00', '11', ''), (D[2], '07:10', '', '133')]
    for i, x in enumerate(data):
        if i: rs(p, 'rowadd', k)
        row(i, *x)
    p.fill(f'#rst{k}1', ''); rs(p, 'esave'); assert 'godzinę' in p.inner_text('#ferr'); p.locator(f'#rst{k}1').press_sequentially('1200'); assert p.input_value(f'#rst{k}1') == '12:00'; assert p.evaluate("['7', '730', '7:5', '2360', '24', 'x'].map(rsTime)") == ['07:00', '07:30', '07:05', '', '', '']
    p.locator('[data-rsdate]').first.click(); p.wait_for_timeout(200); assert p.locator('dialog.wg-picker[open]').count() == 1; p.click('.wg-picker [data-cancel]')
    assert not overflow(p), overflow(p); shot(p, 'r3_entries'); rs(p, 'esave', t=600)
    e = p.evaluate("__mock.db.study_entries"); assert len(e) == 5 and sum(x['weight_g'] is not None for x in e) == 3 and e[4]['given'] is None and e[4]['food_id'] is None, e
    days = p.evaluate("rsDays(D.rsa[0]).map(d => [d.no, d.q, d.n, d.w, d.dw])"); assert days == [[15, 22.5, 2, 120, None], [16, 25, 2, 126, 6], [17, None, 0, 133, 7]], days
    for m in ['food', 'mass', 'both']: rs(p, 'mode', m); assert p.locator('.rsplot .rssvg').count() == 1; shot(p, 'r4_' + m)
    assert p.locator('.rsplot .rsday').count() == 2 and p.locator('.rsplot .rsb').count() == 4 and p.locator('.rsplot .rsday').first.locator('.lt + .dk').count() == 1 and p.locator('.rsplot .rsp').count() == 3
    p.locator('.rsplot [data-rs=pick][data-v="15"]').click(); p.wait_for_timeout(150); assert '22,5 ml, 2×' in p.inner_text('.rsplot .rsread')
    assert not overflow(p), overflow(p)
    # an entry is changed and removed from the day table
    p.locator('.rsrow[data-v="15"]').click(); p.wait_for_timeout(200); p.locator('.rsents [data-rs=edit]').nth(1).click(); p.wait_for_timeout(200); p.fill(f'#rsg{k}0', '13'); rs(p, 'esave', t=500)
    assert p.evaluate("rsDays(D.rsa[0])[0].q") == 23
    # a food with entries stays; the first day cannot pass existing entries
    rs(p, 'form'); rs(p, 'foodadd'); rs(p, 'fooddel', 0); assert 'zapisy' in p.inner_text('#ferr'); rs(p, 'anidel', 0); assert 'zapisy' in p.inner_text('#ferr')
    p.fill('#rsad0', D[1]); p.wait_for_timeout(300); rs(p, 'save'); assert 'pierwszego dnia' in p.inner_text('#ferr'); p.fill('#rsad0', D[0]); p.wait_for_timeout(300)
    assert p.locator('#rsq').count() == 0; p.evaluate("RS_TYPES.feeding.one = false; render()")  # a type with several participants
    p.fill('#rsq', p.evaluate("id => spName(spBy(anById(id).species_id))", a2)); p.wait_for_timeout(350); rs(p, 'aniadd', a2); rs(p, 'save', t=700); assert p.locator('[data-rs=who]').count() == 2
    rs(p, 'add'); assert p.locator('.rsblock').count() == 1; p.locator('[data-rs=epart]').nth(1).click(); p.wait_for_timeout(200); assert p.locator('.rsblock').count() == 2; click(p, '.bl-x[data-rs=close]')
    # reliability of a weighing: chosen under the row once a weight is typed; the most reliable weighing is the weight of the day
    rs(p, 'add'); assert not p.locator(f'#rsk{k}0').is_visible(); row(0, D[0], '06:10', '', '100'); assert p.locator(f'#rsk{k}0').is_visible(); rs(p, 'conf', f'{k}|0|1'); assert p.input_value(f'#rsw{k}0') == '100' and p.locator(f'#rsk{k}0 [aria-pressed=true]').inner_text() == 'Niska'; assert not overflow(p), overflow(p); shot(p, 'r4_conf'); rs(p, 'esave', t=500)
    z = p.evaluate("(d => [d[0].w, d[0].c, __mock.db.study_entries.map(e => e.weight_conf)])(rsDays(D.rsa[0]))"); assert z == [120, 3, [3, None, 3, None, 3, 1]], z
    rs(p, 'mode', 'mass'); assert p.locator('.rsplot .rssvg .rsp.c1').count() == 1 and 'niska' in p.inner_text('.rsplot .rsleg'); rs(p, 'mode', 'both')
    p.evaluate("D.rse.splice(D.rse.findIndex(e => e.weight_conf === 1), 1); __mock.db.study_entries.pop(); render()")
    # a comment and photos: with a feeding and on their own; shown on the study card, in the day table and in the PDF
    img = {'name': 'b.png', 'mimeType': 'image/png', 'buffer': PNG}; n0 = p.evaluate("__mock.db.study_entries.length")
    rs(p, 'add'); assert p.locator('.rsntf').count() == 0; rs(p, 'ntopen'); p.fill(f'#rsn{k}0', 'Je chętnie'); p.set_input_files('[data-rsefile]', img); p.wait_for_timeout(200); assert p.input_value(f'#rsn{k}0') == 'Je chętnie'; row(0, D[1], '18:00', '5', ''); assert not overflow(p), overflow(p); shot(p, 'r4_note'); rs(p, 'esave', t=300); p.wait_for_function("!st.rse", timeout=8000)
    rs(p, 'note'); assert p.locator('[data-rsc=given]').count() == 0; rs(p, 'esave'); assert 'komentarz' in p.inner_text('#ferr'); p.set_input_files('[data-rsefile]', img); p.wait_for_timeout(200); shot(p, 'r4_note2'); rs(p, 'esave', t=300); p.wait_for_function("!st.rse", timeout=8000); p.wait_for_timeout(200)
    N = p.evaluate("__mock.db.study_entries.slice(-2).map(e => [e.given, e.note, 'files' in e, __mock.db.photos.filter(x => x.owner_type === 'study_entry' && x.owner_id === e.id).length])"); assert N == [[5, 'Je chętnie', False, 1], [None, '', False, 1]], N
    assert p.locator('.rsnote1').count() == 2 and 'Je chętnie' in p.inner_text('.rsnote1 >> nth=1') and p.locator('.rsnote1 .rsph').count() == 2; p.locator('.rsnote1').first.scroll_into_view_if_needed(); shot(p, 'r4_notes'); assert not overflow(p), overflow(p)
    rs(p, 'pdf', t=500); assert 'Je chętnie' in p.inner_text('.repdoc'); click(p, '[data-repclose]')
    for _ in range(2): p.locator('.rsnote1 [data-rs=edit]').first.click(); p.wait_for_timeout(200); assert p.locator('.rsntf .rsph img').count() == 1; rs(p, 'edel'); click(p, '.cfbox [data-cf=yes]', t=400)
    assert p.evaluate("[__mock.db.study_entries.length, __mock.db.photos.filter(x => x.owner_type === 'study_entry').length]") == [n0, 0] and p.locator('.rsnote1').count() == 0
    # the sections of the card fold and stay so
    for z, q in [('plan', '.rsplan'), ('chart', '.rsplot'), ('notes', '.rsnote1'), ('days', '.rstab'), ('food', '.rsfood')]:
        assert p.locator(f'[data-rs=sec][data-v={z}]').get_attribute('aria-expanded') == 'true'; rs(p, 'sec', z); assert p.locator(q).count() == 0 and p.locator(f'[data-rs=sec][data-v={z}]').get_attribute('aria-expanded') == 'false'
    p.evaluate("render()"); assert p.locator('.rsplot, .rstab, .rsfood').count() == 0; assert not overflow(p), overflow(p); shot(p, 'r4_fold')
    rs(p, 'note'); click(p, '.bl-x[data-rs=close]'); assert p.locator('[data-rs=sec][data-v=notes]').get_attribute('aria-expanded') == 'true'
    for z in ['plan', 'chart', 'days', 'food']: rs(p, 'sec', z)
    assert p.locator('.rsplot').count() == 1 and p.locator('.rstab').count() == 1 and p.locator('.rsfood').count() == 1
    # the average of the species: other chicks of the same species by the day from hatching; another species and this chick do not count
    assert p.locator('[data-rs=avg]').is_disabled()
    p.evaluate('''() => { const q = D.rsa[0], a = anById(q.animal_id), s0 = D.rs[0]; window.__k = [D.an.length, D.rs.length, D.rsa.length, D.rse.length];
      [['x', a.species_id, 'ml', 20, 100], ['y', a.species_id, 'ml', 30, 140], ['z', a.species_id, 'g', 500, 150], ['v', 'other', 'ml', 900, 900]].forEach(([k, sp, unit, g, w]) => { D.an.push({...a, id: k, species_id: sp, born: '2026-03-01'}); D.rs.push({...s0, id: 's' + k, unit, status: 'done', ended: '2026-03-20'}); D.rsa.push({id: 'p' + k, study_id: 's' + k, animal_id: k, day1: '2026-03-15', day1_no: 15});
        [[15, g, w], [16, g + 10, null]].forEach(([d, given, weight_g], i) => D.rse.push({id: k + i, participant_id: 'p' + k, study_id: 's' + k, at: new Date(`2026-03-${d}T08:00`).toISOString(), given, weight_g})); }); st.rsAn = q.animal_id; render(); }''')
    av = p.evaluate("(a => [a.n, a.D.get(15), a.D.get(16)])(rsAvg(D.rsa[0], D.rs[0]))"); assert av == [3, {'q': 25, 'nq': 2, 'w': 130, 'nw': 3}, {'q': 35, 'nq': 2, 'w': None, 'nw': 0}], av
    p.evaluate("D.rse.find(e => e.id === 'y0').weight_conf = 1"); assert abs(p.evaluate("rsAvg(D.rsa[0], D.rs[0]).D.get(15).w") - (100 + 140 * .25 + 150) / 2.25) < .001; p.evaluate("D.rse.find(e => e.id === 'y0').weight_conf = null")
    assert p.locator('.rsplot .rsav').count() == 0; rs(p, 'avg'); assert p.locator('.rsplot .rsav.q').count() == 1 and p.locator('.rsplot .rsav.w').count() == 1; p.locator('.rsplot [data-rs=pick][data-v="15"]').click(); p.wait_for_timeout(150); assert '25 ml · 130 g' in p.inner_text('.rsplot .rsread small'); assert not overflow(p), overflow(p); shot(p, 'r4_avg')
    rs(p, 'mode', 'mass'); assert p.locator('.rsplot .rsav').count() == 1; rs(p, 'mode', 'both'); rs(p, 'avg'); assert p.locator('.rsplot .rsav').count() == 0
    p.evaluate("[D.an, D.rs, D.rsa, D.rse].forEach((l, i) => { l.length = __k[i]; }); render()")
    # PDF
    rs(p, 'pdf', t=500); t = p.inner_text('.repdoc'); assert 'Mieszanka A' in t and '10,5 g na 30 ml wody' in t and 'Wszystkie zapisy' in t; assert p.locator('.repdoc .rssvg').count() == 3; shot(p, 'r5_pdf'); click(p, '[data-repclose]')
    # a corrected birth date moves the days; without it — the typed number
    assert p.evaluate("id => { const a = anById(id), b = a.born, o = []; a.born = ymd(Date.now() - 20 * DAY); o.push(rsDays(D.rsa[0])[0].no); a.born = null; o.push(rsDays(D.rsa[0])[0].no); a.born = b; return o; }", a1) == [18, 15]
    # the animal card and its weight chart
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(200); assert 'Odkarmianie koronka' in p.inner_text('.rsbox'); assert p.evaluate("id => wcPoints(anById(id)).length", a1) == 3
    p.locator('[data-rs=fold]').scroll_into_view_if_needed(); assert not overflow(p), overflow(p); shot(p, 'r6_card')
    p.evaluate("id => { st.chart = {k: 'w', id, per: 30}; render(); }", a1); p.locator('.chsheet .chrow').first.click(); p.wait_for_timeout(250); assert p.evaluate("st.scr") == 'rscard'
    # languages, dark, narrow phone and PC
    for l in ['ru', 'en']:
        p.evaluate("l => { lang = l; render(); }", l); p.wait_for_timeout(100); assert not overflow(p), overflow(p); shot(p, 'r7_' + l)
    p.evaluate("lang = 'pl'; document.documentElement.dataset.theme = 'dark'; render()"); shot(p, 'r8_dark'); p.evaluate("document.documentElement.dataset.theme = 'light'")
    p.set_viewport_size({"width": 320, "height": 700}); p.wait_for_timeout(250); assert not overflow(p), overflow(p); rs(p, 'add'); assert not overflow(p), overflow(p); shot(p, 'r9_320'); click(p, '.bl-x[data-rs=close]')
    for w, h in [(1366, 768), (820, 1180)]:
        p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(300); p.evaluate("go({scr: 'studies'})"); p.wait_for_timeout(150); rs(p, 'open'); assert not overflow(p), overflow(p); assert w < 1000 or p.locator('.pc-list .pcsel').count() == 1; shot(p, f'r10_{w}')
        rs(p, 'add'); shot(p, f'r11_{w}_form'); click(p, '.bl-x[data-rs=close]'); rs(p, 'form'); shot(p, f'r12_{w}_edit'); click(p, '.bl-x[data-rs=close]')
    p.set_viewport_size({"width": 1280, "height": 590}); p.wait_for_timeout(300); assert p.evaluate("(e => e.scrollHeight <= e.clientHeight)(document.querySelector('.pc-rail'))"); shot(p, 'r13_low')
    p.set_viewport_size({"width": 390, "height": 844}); p.wait_for_timeout(250)
    # finished: no adding; then removed with everything in it
    rs(p, 'page', 'overview'); rs(p, 'end'); click(p, '.cfbox [data-cf=yes]', t=400); assert p.locator('[data-rs=add]').count() == 0 and p.evaluate("D.rs[0].status") == 'done'
    rs(p, 'form'); rs(p, 'delete'); click(p, '.cfbox [data-cf=yes]', t=500); assert p.evaluate("[D.rs, D.rsf, D.rsa, D.rse].every(l => !l.length) && !__mock.db.study_entries.length") and p.evaluate("st.scr") == 'studies'
    # without the tables the section is hidden and the app works
    p.evaluate("rsOn = false; go({scr: 'more'})"); assert p.locator('[data-scr=studies]').count() == 0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('research passed')
