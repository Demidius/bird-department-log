# A record for an enclosure goes to its animals: the form lists them (tick off the ones it is not about), weighing / scores are typed in the list,
# each ticked animal gets its own record (f.via = the place, shared f.batch), the place journal shows one row; nobody ticked → a record of the place only (f.noani);
# older place records show in the cards of the animals that were there then; temperature stays with the place. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    # an older record of the place, made before the list existed (no f.ani) — shows in the cards of the animals that were there then
    OLD = """(() => { const db = __mock.db, A = db.collection, n = A.map(a => a.encl).find(e => A.filter(a => a.encl === e).length >= 3);
      db.records.push({id: crypto.randomUUID(), type: 'obs', bird: n, species_id: null, f: {k: 'env', what: [0], place: n}, note: 'old place note', event_at: new Date(Date.now() - 3600e3).toISOString(), created_by: __mock.users[0].id, created_at: new Date().toISOString()}); })()"""
    p = page(b, pre=OLD)
    pname = p.evaluate("__mock.db.records.find(r => r.note === 'old place note').f.place")
    pid = p.evaluate("n => plByName(n).id", pname)
    res = p.evaluate("id => [plById(id), ...plDesc(id)].flatMap(anOfPlace).map(a => a.id)", pid)
    assert len(res) >= 3, res
    assert all(p.evaluate("id => recsOf(anById(id)).some(r => r.note === 'old place note')", a) for a in res)

    # 1) weighing: the list with weight boxes, one animal ticked off
    p.evaluate("id => go({scr: 'pcard', plc: id})", pid); p.wait_for_timeout(200)
    click(p, '[data-add=pl]'); click(p, '[data-kind=weigh]')
    assert p.locator('.pll .plk').count() == len(res), p.locator('.pll .plk').count()
    assert p.locator('.pll .plk input[data-in$=".w"]').count() == len(res)
    click(p, f'[data-plk="{res[0]}"]')
    assert p.locator('.pll .plk input[data-in$=".w"]').count() == len(res) - 1
    assert p.locator('.pll .plk.off').count() == 1
    shot(p, 'pl1_weigh_list')
    for i, aid in enumerate(res[1:]): p.fill(f'[data-in="pa.{aid}.w"]', f'0,{i + 3}')
    click(p, '[data-save]', t=700)
    rows = p.evaluate("n => __mock.db.records.filter(r => ((r.f || {}).k || r.type) === 'weigh' && (r.f || {}).via === n).map(r => [r.bird, r.f.w, r.f.batch])", pname)
    assert len(rows) == len(res) - 1, rows
    assert len({r[2] for r in rows}) == 1 and rows[0][2], rows
    assert sorted(r[1] for r in rows) == [round(0.3 + 0.1 * i, 1) for i in range(len(res) - 1)], rows
    # place journal: one grouped row; the card of a weighed animal has its record, the ticked-off one not
    p.evaluate("id => go({scr: 'pcard', plc: id})", pid); p.wait_for_timeout(250)
    row = p.locator('.cardscr .bl-rec', has_text=f'· {len(res) - 1} zwierz')  # one row: «Ważenie · N zwierząt», details on the record page
    assert row.count() == 1, p.inner_text('.cardscr')
    row.scroll_into_view_if_needed(); p.wait_for_timeout(100); shot(p, 'pl2_place_journal')
    row.click(); p.wait_for_timeout(300); assert p.locator('.plbatch .plrow').count() == len(res) - 1
    p.evaluate("id => go({scr: 'pcard', plc: id})", pid); p.wait_for_timeout(250)
    has = lambda aid: p.evaluate("id => recsOf(anById(id)).some(r => r.k === 'weigh' && r.f.via)", aid)
    assert has(res[1]) and not has(res[0])
    # 2) nobody ticked → one record of the place, f.noani
    click(p, '[data-add=pl]'); click(p, '[data-kind=env]')
    click(p, '[data-plkall="0"]'); assert p.locator('.pll .plk.off').count() == len(res)
    click(p, '[data-fv=what][data-i="0"]'); click(p, '[data-save]', t=600)
    r = p.evaluate("n => __mock.db.records.filter(r => (r.f || {}).place === n && (r.f || {}).k === 'env').pop().f", pname)
    assert r.get('place') == pname and r.get('noani') == 1 and 'ani' not in r, r
    assert not p.evaluate("id => recsOf(anById(id)).some(r => r.f.place && r.f.k === 'env' && !r.note)", res[1])
    # 3) env for everybody → each card gets it
    click(p, '[data-add=pl]'); click(p, '[data-kind=env]'); click(p, '[data-fv=what][data-i="1"]'); click(p, '[data-save]', t=700)
    assert all(p.evaluate("id => recsOf(anById(id)).some(r => r.k === 'env' && r.f.via)", a) for a in res)
    # 4) scores in the list: only animals with a score get a record
    click(p, '[data-add=pl]'); click(p, '[data-kind=score]')
    p.select_option('[data-scale]', 'general')
    assert p.locator('.pll .plk .sc-options').count() == len(res)
    click(p, f'[data-animal="{res[0]}"][data-index="0"]'); click(p, f'[data-animal="{res[1]}"][data-index="2"]'); click(p, '[data-save]', t=700)
    sc = p.evaluate("n => __mock.db.records.filter(r => (r.f || {}).k === 'score' && r.f.via === n).map(r => r.f.ratings[0]).sort()", pname)
    assert sc == [0, 2], sc
    # 5) temperature: no list
    click(p, '[data-add=pl]'); click(p, '[data-kind=temp]'); assert p.locator('.pll').count() == 0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('place records passed: list of animals with tick-off, weights and scores in the list, a record for each ticked animal, one row in the place journal, place-only when nobody is ticked.')
