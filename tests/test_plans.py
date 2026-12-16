# plans.js: regular procedures — weighing of an enclosure every month (whole month, list in «Ongoing», counter, done ones below, gone when all done),
# a one-day bath for one animal («Needs action»), days of the week, overdue → move / skip, end task; expected hatching → «Did it happen?»
# (Not yet → record exq and hidden till tomorrow; Yes → the hatching form opens). Reuses test_newui.py helpers.
import pathlib, sys, datetime
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

def tasks(p): return p.evaluate("taskCards().filter(x => (x.plan || x.exq) && !x.doneToday).map(x => [x.id, x.need, x.who + ' · ' + x.what, x.occ ? x.occ.todo.length : -1, !!x.late])")
def finished(p): return p.evaluate("taskCards().filter(x => (x.plan || x.exq) && x.doneToday).map(x => [x.id, x.meta])")

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    pid = p.evaluate("D.pl.find(x => anOfPlace(x).length >= 3).id")
    res = p.evaluate("id => [plById(id), ...plDesc(id)].flatMap(anOfPlace).map(a => a.id)", pid)
    # 1) weighing of the enclosure, every month — the whole month
    p.evaluate("id => go({scr: 'pcard', plc: id})", pid); p.wait_for_timeout(200)
    click(p, '[data-add=pl]'); click(p, '[data-kind=plan]')
    click(p, '[data-fv=pk][data-i="1"]')
    if p.locator('.dd-btn').count():  # «When» is a drop-down (a long option): a short list has no search box
        p.locator('.dd-btn').last.click(); p.wait_for_timeout(150); assert p.locator('.dd.open .dd-q').count() == 0; shot(p, 'pn0_when_list')
    click(p, '[data-fv=pm][data-i="4"]'); click(p, '[data-fv=unit][data-i="1"]')
    shot(p, 'pn1_form')
    click(p, '[data-save]', t=600)
    plan = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'plan').pop().f")
    assert plan['pk'] == 1 and plan['pm'] == 4 and plan['unit'] == 1 and len(plan['ani']) == len(res) and plan.get('place'), plan
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
    t = tasks(p); assert len(t) == 1 and t[0][1] is False and t[0][3] == len(res), t
    assert p.locator('.plrow').count() == 0, 'ongoing: a short line only'  # list only in the record card
    assert p.evaluate("taskCards().find(x => x.plan && !x.doneToday).cnt") == [len(res), len(res)]
    k = p.evaluate("(() => { const x = taskCards().find(x => x.plan && !x.doneToday); return x.plan.id + '|' + x.occ.key; })()")
    p.evaluate("id => go({scr: 'rcard', rec: id})", k.split('|')[0]); p.wait_for_timeout(250)
    assert p.locator('.plrow:not(.done)').count() == len(res)
    p.fill(f'[data-plw="{k}|{res[1]}"]', '0,45'); click(p, f'[data-pldo="{k}|{res[1]}"]', t=500)
    click(p, '[data-save]', t=500)
    w = p.evaluate("id => __mock.db.records.filter(r => (r.f || {}).plan === id).map(r => [r.bird, r.f.w, r.f.occ])", k.split('|')[0])
    assert len(w) == 1 and w[0][1] == 0.45, w
    assert p.locator('.plrow.done').count() == 1 and p.locator('.plrow:not(.done)').count() == len(res) - 1
    assert p.evaluate("[...document.querySelectorAll('.pllist .plrow')].pop().classList.contains('done')")
    shot(p, 'pn2_weighing')
    # the record card of the plan: what / when / animals instead of «From / To», the list with species to mark
    facts = p.inner_text('.cardscr .bl-facts'); assert 'Skąd' not in facts and 'Ważenie' in facts, facts
    assert p.locator('.plrc .plrow:not(.done)').count() == len(res) - 1 and p.locator('.plrc .pln2 em').count() == len(res)
    p.fill(f'.plrc [data-plw="{k}|{res[2]}"]', '0,7'); click(p, f'.plrc [data-pldo="{k}|{res[2]}"]', t=500)
    click(p, '[data-save]', t=500)
    assert p.locator('.plrc .plrow.done').count() == 2
    shot(p, 'pn2b_plan_card')
    y = p.evaluate("(() => { const s = document.querySelector('.cardscr .scroll'); s.scrollTop = 260; return s.scrollTop; })()")
    p.locator(f'.plrc .plname[data-ani="{res[0]}"]').click(); p.wait_for_timeout(300); assert p.evaluate("st.scr === 'card' && st.ani") == res[0]  # the name opens the animal card
    p.go_back(); p.wait_for_timeout(400)  # back: the record card where it was scrolled
    assert p.evaluate("st.scr") == 'rcard' and abs(p.evaluate("document.querySelector('.cardscr .scroll').scrollTop") - y) < 3, p.evaluate("document.querySelector('.cardscr .scroll').scrollTop")
    for a in res:
        if a in (res[1], res[2]): continue
        p.fill(f'[data-plw="{k}|{a}"]', '1,2'); click(p, f'[data-pldo="{k}|{a}"]', t=400)
        click(p, '[data-save]', t=500)
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(250)
    assert tasks(p) == [], tasks(p)
    # all done today → «Finished tasks» with the list (to check and undo)
    fin = finished(p); assert len(fin) == 1 and fin[0][1].startswith(f'Zrobione: {len(res)} z {len(res)}'), fin
    assert p.locator('.ns-done .plrow.done').count() == len(res)
    shot(p, 'pn2c_finished')
    # journal: one row for the whole weighing, the record page lists every animal; each animal card has its own entry
    click(p, '[data-scr=logs]'); p.wait_for_timeout(250)
    row = p.locator('.bl-rec', has_text=f'Ważenie · {len(res)} zwierz'); assert row.count() == 1, p.inner_text('.scroll')[:400]
    row.click(); p.wait_for_timeout(300); assert p.locator('.plbatch .plrow').count() == len(res)
    shot(p, 'pn2d_batch_record')
    assert all(p.evaluate("id => recsOf(anById(id)).some(r => r.k === 'weigh' && r.f.plan)", a) for a in res)
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(200)
    # 2) one-day bath for one animal today → «Needs action»; done → gone
    a1 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp && !isMammal(spBy(a.species_id))).id")
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kind=plan]'); click(p, '[data-fv=pk][data-i="0"]'); click(p, '[data-fv=pm][data-i="0"]')
    p.fill('[data-in="fv.d"]', datetime.date.today().isoformat()); click(p, '[data-save]', t=600)
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
    t = tasks(p); assert len(t) == 1 and t[0][1] is True, t
    k2 = p.evaluate("(() => { const x = taskCards().find(x => x.plan && !x.doneToday); return x.plan.id + '|' + x.occ.key; })()")
    click(p, f'[data-pldo="{k2}|{a1}"]', t=500)
    assert tasks(p), 'opening the form must not complete the task'
    p.fill('[data-in="note"]', 'bath note')
    photo = {'name':'bath.png', 'mimeType':'image/png', 'buffer':p.screenshot()}
    p.locator('[data-fphoto]:not([data-hq])').set_input_files(photo)
    click(p, '[data-save]', t=600)
    rid = p.evaluate("D.rec.find(r => r.note === 'bath note').id")
    p.evaluate("id => go({scr:'rcard', rec:id})", rid)
    p.wait_for_selector('.pgrid [data-open]',timeout=3000)
    p.locator('[data-upload="record:'+rid+'"]').set_input_files(photo)
    p.wait_for_function("document.querySelectorAll('.pgrid [data-open]').length === 2", timeout=3000)
    click(p, '.bl-btn[data-editrec]')
    p.locator('[data-fphoto]:not([data-hq])').set_input_files(photo)
    click(p, '[data-save]', t=600)
    p.wait_for_function("id => !st.add && D.ph.filter(x => x.owner_type === 'record' && x.owner_id === id).length === 3", arg=rid, timeout=10000)
    p.evaluate("go({scr:'now'})")
    assert p.evaluate("id => __mock.db.records.some(r => (r.f || {}).plan === id && (r.f.kind || [])[0] === 8)", k2.split('|')[0])
    assert tasks(p) == [], tasks(p)
    # 3) days of the week: today's weekday → today; 4) overdue period → move / skip; 5) end task
    p.evaluate("""(async () => { const a = anById('%s'), wd = (new Date().getDay() + 6) %% 7, d = n => ymd(Date.now() + n * DAY);
      await addRecord('plan', a.name, a.species_id, {pk: 2, pname: 'Pazury', pm: 2, wd: [wd], s: d(0), ani: [a.name]}, '', Date.now());
      await addRecord('plan', a.name, a.species_id, {pk: 0, pm: 1, from: d(-6), to: d(-2), ani: [a.name]}, '', Date.now()); render(); })()""" % a1)
    p.wait_for_timeout(400)
    t = tasks(p); assert len(t) == 2 and all(x[1] for x in t), t
    assert any(x[4] for x in t), t
    assert p.locator('.bl-task.plate').count() >= 1 and p.locator('.bl-task.plate .who').first.inner_text() in ('Kąpiel', 'Pazury')
    shot(p, 'pn3_overdue')
    late = p.evaluate("(() => { const x = taskCards().find(x => x.plan && x.late); return x.plan.id + '|' + x.occ.key; })()")
    click(p, f'[data-plmv="{late}"]'); click(p, f'[data-plmvok="{late}"]', t=500)
    t = tasks(p); assert len(t) == 2 and not any(x[4] for x in t), t  # the period moved to tomorrow — ongoing again
    assert p.evaluate("taskCards().some(x => x.plan && !x.need && x.occ.moved)")
    for i in range(2):  # skip: the weekday task in «Now», the moved period (ongoing — no buttons in «Now») in its record card
        wk = p.evaluate("(() => { const x = taskCards().find(x => x.plan && x.need && !x.doneToday) || taskCards().find(x => x.plan && !x.doneToday); return x.plan.id + '|' + x.occ.key; })()")
        if i: p.evaluate("id => go({scr: 'rcard', rec: id})", wk.split('|')[0]); p.wait_for_timeout(250)
        click(p, f'[data-plskip="{wk}"]', t=500); assert len(tasks(p)) == 1 - i, tasks(p)
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(200)
    assert p.evaluate("taskCards().length >= 0 && calEvents().size > 0")
    click(p, '[data-scr=cal]'); p.wait_for_timeout(200)
    assert p.evaluate("[...calEvents().values()].flat().some(e => e.exp && e.r && e.r.f && e.r.f.pname === 'Pazury' && e.at > Date.now())")  # upcoming days in the calendar
    # end the weekly task
    p.evaluate("go({scr: 'now'})")
    p.evaluate("(() => { const p = D.rec.find(r => r.k === 'plan' && r.f.pname === 'Pazury'); return addRecord('plan_x', p.bird, p.sp, {plan: p.id, act: 'end'}, '', Date.now()); })()"); p.wait_for_timeout(300)
    assert not p.evaluate("calEvents() && [...calEvents().values()].flat().some(e => e.exp && e.r && e.r.f && e.r.f.pname === 'Pazury')")
    # 6) expected hatching passed → did it happen?
    bird = p.evaluate("""(() => { const a = D.an.find(a => a.status !== 'out' && isBird(spBy(a.species_id)) && !a.grp); const s = spBy(a.species_id); s.info = Object.assign({}, s.info, {incub_days: 20});
      return addRecord('incub', a.name, a.species_id, {}, '', Date.now() - 22 * DAY).then(r => { render(); return [a.id, r.id]; }); })()""")
    p.wait_for_timeout(300)
    t = [x for x in tasks(p) if x[0].startswith('Q')]; assert len(t) == 1 and t[0][1] is True, tasks(p)
    shot(p, 'pn4_question')
    p.fill(f'[data-exqn="{bird[1]}"]', 'jaja jeszcze całe'); click(p, f'[data-exq="{bird[1]}"][data-ans="0"]', t=500)
    assert p.evaluate("id => __mock.db.records.some(r => (r.f || {}).k === 'exq' && r.f.of === id && r.note === 'jaja jeszcze całe')", bird[1])
    assert not [x for x in tasks(p) if x[0].startswith('Q')] and [x for x in finished(p) if x[0].startswith('Q')]  # «not yet» today: in «Finished tasks» with Undo
    click(p, f'.bl-task[data-trec="{bird[1]}"] .exqun', t=500); assert not p.evaluate("id => __mock.db.records.some(r => (r.f || {}).k === 'exq' && r.f.of === id)", bird[1])
    assert [x for x in tasks(p) if x[0].startswith('Q')][0][1] is True  # undone: asked again
    click(p, f'[data-exq="{bird[1]}"][data-ans="0"]', t=500)
    # tomorrow it asks again; «Yes» opens the hatching form for the animal
    p.evaluate("id => { const r = D.rec.find(x => x.k === 'exq' && x.f.of === id); r.at -= DAY; render(); }", bird[1]); p.wait_for_timeout(200)
    assert [x for x in tasks(p) if x[0].startswith('Q')]
    click(p, f'[data-exq="{bird[1]}"][data-ans="1"]', t=400)
    assert p.evaluate("st.add && st.add.kind === 'hatch' && st.add.ani") == bird[0], p.evaluate("st.add && [st.add.kind, st.add.ani]")
    # parents: the animal itself (sex unknown too) and «+ Add animal» — any other animal by search
    par = p.evaluate("st.add.fv.par"); assert len(par) == 1, par
    other = p.evaluate("id => { const a = anById(id); return D.an.find(x => x.status !== 'out' && !x.grp && x.id !== a.id && x.species_id !== a.species_id); }", bird[0])
    click(p, '[data-brdadd]'); p.type('#brdq', other['name'].split(' ')[0][:6]); p.wait_for_timeout(200)
    click(p, f'.brdadd [data-ms="{other["name"]}"]')
    assert p.evaluate("st.add.fv.par.length") == 2 and p.locator('.brdadd').count() == 0
    shot(p, 'pn5_hatch_form')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('plans passed: monthly weighing of an enclosure, one-day bath, weekdays, overdue move / skip, end, expected hatching question.')
