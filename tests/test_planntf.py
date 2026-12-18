# planntf.js: «Remind me» for regular procedures — in the plan form (subscription made after saving, with the time) and in the plan's
# record card (on / off, time); the bell mark on its card in «Now». Reuses test_newui.py helpers.
import pathlib, sys, datetime
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

subs = lambda p: p.evaluate("__mock.db.notify_subs.map(s => [s.kind, s.target, s.opts])")
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844); p.context.grant_permissions(['notifications'], origin='https://zoo.test')
    p.evaluate("window.__PROTO = {}")
    a1 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id")
    p.evaluate("id => go({scr: 'card', ani: id})", a1); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-plg=health]'); click(p, '[data-fv=pk][data-i="0"]'); click(p, '[data-fv=pm][data-i="0"]')
    p.fill('[data-in="fv.d"]', datetime.date.today().isoformat())
    click(p, '.ntform [data-ntc]'); assert p.locator('[data-pn-form][aria-pressed=false]').count() == 1
    click(p, '[data-pn-form]'); p.fill('[data-pn-at]', '07:45'); p.locator('[data-pn-at]').dispatch_event('change'); p.wait_for_timeout(200)
    assert p.input_value('[data-pn-at]') == '07:45' and p.inner_text('.ntform .ntc-names') == 'Ja' and p.locator('.ntc.on').count() == 1
    shot(p, 'pn_ntf_form')
    click(p, '[data-save]', t=700)
    pid = p.evaluate("__mock.db.records.filter(r => (r.f || {}).k === 'plan').pop().id")
    assert ['task', pid, {'at': '07:45'}] in subs(p), subs(p)
    # «Now»: the bell on the plan card
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
    assert p.locator(f'.bl-task[data-trec="{pid}"] .ntmark').count() >= 1
    # record card: the switch is on, with the time; off → no subscription; on again → 09:00
    p.evaluate("id => go({scr: 'rcard', rec: id})", pid); p.wait_for_timeout(250)
    if not p.locator('.ntcard [data-ntf-task]').count(): click(p, '.ntcard [data-ntc]')
    assert p.locator('.ntcard .ntc.on').count() == 1 and p.locator('.ntcard [data-ntf-task][aria-pressed=true]').count() == 1
    assert p.inner_text('.ntcard .ntc-names') == 'Ja' and p.locator('.ntcard [data-ntf-at]').count() == 1, p.inner_text('.ntcard')
    shot(p, 'pn_ntf_card')
    click(p, '.ntcard [data-ntf-task]', t=400); assert not [s for s in subs(p) if s[1] == pid]
    click(p, '.ntcard [data-ntf-task]', t=400); assert ['task', pid, {'at': '09:00'}] in subs(p), subs(p)
    # an ended plan: no switch
    p.evaluate("id => { const r = D.rec.find(x => x.id === id); return addRecord('plan_x', r.bird, r.sp, {plan: id, act: 'end'}, '', Date.now()).then(render); }", pid); p.wait_for_timeout(300)
    assert p.locator('.ntcard [data-ntf-task]').count() == 0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('plan reminders passed: form switch with time, record card on / off, bell in Now, none for an ended plan.')
