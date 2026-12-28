# studyplan.js «Plan karmienia»: times for a day / a period, for all animals or one; today's times on the study card; «Teraz»: a card when the time
# comes, «Podane» opens the form filled in and closes the time; a feeding without the button within 45 min closes the nearest time only.
import pathlib, sys, datetime
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
def rsp(p, c, v=None, t=250): p.locator(f'[data-rsp="{c}"]' + (f'[data-v="{v}"]' if v is not None else '') + (':not(.scrim)' if c == 'close' else '')).first.click(); p.wait_for_timeout(t)
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b); p.set_default_timeout(6000)
    d = datetime.date.today(); clock = lambda h, m=0, n=0: p.clock.set_fixed_time(datetime.datetime.combine(d + datetime.timedelta(days=n), datetime.time(h, m)))
    clock(6, 0)
    p.evaluate("""async () => { const own = {department: 'ptaszarnia', created_by: me, created_at: new Date(Date.now() - 5 * DAY).toISOString()}, S = uuid(), A = D.an.filter(a => a.status !== 'out' && !a.grp && a.department !== 'cites').slice(0, 2);
      __mock.db.studies.push({id: S, ...own, kind: 'feeding', name: 'Badanie T', note: '', unit: 'ml', status: 'active'});
      __mock.db.study_foods.push({id: uuid(), study_id: S, ...own, name: 'Mix', dry_g: 10, water_ml: 30, note: '', sort: 0});
      for (const a of A) __mock.db.study_animals.push({id: uuid(), study_id: S, ...own, animal_id: a.id, animal_name: a.name, day1: ymd(Date.now() - 5 * DAY), day1_no: 1});
      for (const t of ['studies', 'study_foods', 'study_animals', 'study_entries', 'study_plans']) await LOAD[t](); go({scr: 'rscard', rsId: S}); }"""); p.wait_for_timeout(300)
    click(p, '[data-rs=page][data-v=overview]')
    sid = p.evaluate("D.rs[0].id"); assert 'Ustaw godziny' in p.inner_text('.cardscr')
    rsp(p, 'new'); rsp(p, 'save'); assert p.inner_text('#ferr')
    # a tap on an hour adds it, a second tap takes it away; minutes — in the time's own field; one more time in the same hour
    for h in ['14', '7', '9', '10', '9']: rsp(p, 'hour', h, 80)
    assert p.evaluate("st.rsp.times") == ['07:00', '10:00', '14:00']; p.fill('#rspt1', '10:30'); assert p.locator('.rshours [aria-pressed=true]').count() == 3
    rsp(p, 'tadd'); p.fill('#rspt3', '14:40'); assert p.evaluate("st.rsp.times") == ['07:00', '10:30', '14:00', '14:40']; rsp(p, 'tdel', '3'); rsp(p, 'tadd')  # an empty field is left out
    rsp(p, 'hour', '10', 80); assert '10:00' in p.evaluate("st.rsp.times") and '10:30' in p.evaluate("st.rsp.times"); rsp(p, 'hour', '10', 80); rsp(p, 'hour', '20:30', 80); assert p.evaluate("st.rsp.times") [-1] == '20:30'; rsp(p, 'hour', '20:30', 80); assert '20:30' not in p.evaluate("st.rsp.times") and '10:30' in p.evaluate("st.rsp.times")  # «:30» next to the hour
    rsp(p, 'hour', '18'); rsp(p, 'food', p.evaluate("D.rsf[0].id")); p.fill('#rspam', '8,5'); assert not overflow(p), overflow(p); shot(p, 'p1_form')
    p.evaluate("history.back()"); p.wait_for_timeout(250); assert p.locator('.cfbox').count() == 1; click(p, '.cfbox [data-cf=no]')
    rsp(p, 'save', t=500); x = p.evaluate("__mock.db.study_plans[0]"); assert x['times'] == ['07:00', '10:30', '14:00', '18:00'] and x['amount'] == 8.5 and x['day_to'] is None and x['participant_id'] is None and x['remind'] == [p.evaluate("me")], x
    assert p.locator('.rsslots i').count() == 4; assert not overflow(p), overflow(p); shot(p, 'p2_card')
    base = p.evaluate("rspPlanDay(D.rsa[0], ymd(Date.now()))"); assert base['q'] == 34 and base['n'] == 4 and p.locator('.rsplot .rsplanf').count() == 3, base  # today and two days ahead, before any entry
    # one more time for one animal on one day: the times add up
    rsp(p, 'new'); rsp(p, 'part', p.evaluate("D.rsa[0].id")); rsp(p, 'one', '1'); rsp(p, 'hour', '12'); rsp(p, 'save', t=500)
    S = lambda i: p.evaluate("i => rspSlots(D.rsa[i], ymd(Date.now())).map(o => o.t + (o.done ? '+' : ''))", i)
    assert S(0) == ['07:00', '10:30', '12:00', '14:00', '18:00'] and S(1) == ['07:00', '10:30', '14:00', '18:00']
    assert p.evaluate("rspSlots(D.rsa[0], ymd(Date.now() + DAY)).map(o => o.t)") == ['07:00', '10:30', '14:00', '18:00']
    # «Teraz»: before the time — the next one, without a button
    p.evaluate("go({scr: 'now'})"); assert p.locator('[data-rsp=give]').count() == 0 and 'Karmienie o 07:00' in p.inner_text('.scroll')
    clock(7, 12); p.evaluate("render()"); assert p.locator('[data-rsp=give]').count() == 1 and 'minęło 12 min' in p.inner_text('.scroll') and '8,5 ml' in p.inner_text('.scroll'); assert not overflow(p), overflow(p); shot(p, 'p3_now')
    rsp(p, 'give'); assert p.locator('.rsblock').count() == 2 and p.evaluate("Object.values(st.rse.rows).map(r => [r[0].time, r[0].given])") == [['07:12', '8,5'], ['07:12', '8,5']]; shot(p, 'p4_give')
    k = p.evaluate("Object.keys(st.rse.rows)"); p.fill(f'#rsg{k[1]}0', ''); p.locator('[data-rs=esave]').click(); p.wait_for_timeout(500)
    assert S(0)[0] == '07:00+' and S(1)[0] == '07:00'  # the second one was not fed yet: its card stays
    assert p.locator('[data-rsp=give]').count() == 1; clock(9, 40); p.evaluate("render()"); rsp(p, 'give'); p.locator('[data-rs=esave]').click(); p.wait_for_timeout(500)
    e = p.evaluate("__mock.db.study_entries[1]"); assert e['slot'].endswith(' 07:00') and S(1) == ['07:00+', '10:30', '14:00', '18:00'], (e, S(1))  # given late: 10:30 stays open
    # without the button: the nearest time within 45 min, one only
    clock(11, 30); p.evaluate("""async () => { const p = D.rsa[0]; await sb.from('study_entries').insert({id: uuid(), study_id: p.study_id, department: 'ptaszarnia', participant_id: p.id, at: new Date().toISOString(), given: 9, weight_g: null, food_id: null, slot: null, created_by: me}); await LOAD.study_entries(); render(); }""")
    assert S(0) == ['07:00+', '10:30', '12:00+', '14:00', '18:00'], S(0)
    # the push link; editing and removing; a finished study is silent
    p.evaluate("id => ntfOpen('rs', id)", sid); p.wait_for_timeout(200); assert p.evaluate("st.scr") == 'rscard' and p.evaluate("id => ntfLink('./?n=rs:' + id)[0]", sid) == 'rs'
    click(p, '[data-rs=page][data-v=overview]')
    rsp(p, 'edit', p.evaluate("D.rsp.find(x => x.day_to).id")); rsp(p, 'del'); click(p, '.cfbox [data-cf=yes]', t=500); assert len(p.evaluate("__mock.db.study_plans")) == 1
    # a portion for each feeding; a running plan keeps its past days: it ends yesterday, the changed one goes on from today
    clock(8, 0, 2); p.evaluate("render()"); rsp(p, 'edit', p.evaluate("D.rsp[0].id")); rsp(p, 'each', '1'); assert p.input_value('#rspa1') == '8,5'
    p.fill('#rspa0', '6'); p.fill('#rspa3', ''); assert '23' in p.inner_text('.rssum'); rsp(p, 'save'); assert '18:00' in p.inner_text('#ferr'); p.fill('#rspa3', '10'); assert '33 ml' in p.inner_text('.rssum'); shot(p, 'p6_each'); assert not overflow(p), overflow(p); rsp(p, 'save', t=600)
    P = p.evaluate("__mock.db.study_plans.map(x => [x.day_from, x.day_to, x.amount, x.amounts])"); D0 = [str(d + datetime.timedelta(days=n)) for n in range(3)]
    assert P == [[D0[0], D0[1], 8.5, None], [D0[2], None, None, [6, 8.5, 8.5, 10]]], P
    assert p.evaluate("[0, 1, 2].map(n => rspPlanDay(D.rsa[0], ymd(Date.now() - n * DAY)).q)") == [33, 34, 34] and p.evaluate("rspSlots(D.rsa[0], ymd(Date.now())).map(o => o.amount)") == [6, 8.5, 8.5, 10]
    assert p.locator('.rsplot .rsplanf').count() == 5; p.locator('.rsplot .rsplanf').first.scroll_into_view_if_needed(); shot(p, 'p7_chart')
    rsp(p, 'edit', p.evaluate("D.rsp.find(x => !x.day_to).id")); p.locator('#rspt1').fill('11:15'); assert p.inner_text('[data-rspl="1"]') == '11:15' and p.evaluate("st.rsp.am['11:15']") == '8,5'; rsp(p, 'each', ''); p.fill('#rspam', '7'); rsp(p, 'save', t=500); assert p.evaluate("rspPlanDay(D.rsa[0], ymd(Date.now())).q") == 28 and len(p.evaluate("D.rsp")) == 2
    clock(8, 0, 3); p.evaluate("render()"); rsp(p, 'edit', p.evaluate("D.rsp.find(x => !x.day_to).id")); rsp(p, 'del'); click(p, '.cfbox [data-cf=yes]', t=500); assert len(p.evaluate("D.rsp")) == 2 and p.evaluate("rspPlanDay(D.rsa[0], ymd(Date.now()))") is None and p.evaluate("rspPlanDay(D.rsa[0], ymd(Date.now() - DAY)).q") == 28
    for l in ['ru', 'en']: p.evaluate("l => { lang = l; render(); }", l); assert not overflow(p), overflow(p)
    p.evaluate("lang = 'pl'; render()")
    for w, h in [(320, 700), (1366, 768)]: p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(300); rsp(p, 'new'); assert not overflow(p), overflow(p); shot(p, f'p5_{w}'); rsp(p, 'close')
    p.evaluate("D.rs[0].status = 'done'"); assert p.evaluate("rspToday().length") == 0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('studyplan passed')
