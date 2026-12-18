# notify.js: task «⋯» menu, record card and new-task form → «Remind me» (lead time), card bell → events + one-time reminder, «More» → «Notifications»
# (this device on / off, test notification, subscriptions listed, opened, deleted), back button closes the bell sheet.
# Only own rows (user_id); pushes go only to the user's enabled devices. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

subs = lambda p: p.evaluate("__mock.db.notify_subs.map(s => [s.kind, s.opts])")
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844); p.context.grant_permissions(['notifications'], origin='https://zoo.test')
    p.evaluate("window.__PROTO = {}")  # like the prototype: no service worker / push service in the test browser
    click(p, '[data-scr=more]'); assert p.locator('[data-scr=ntf]').count() == 1
    click(p, '[data-scr=ntf]'); assert p.locator('[data-ntf-dev][aria-checked=false]').count() == 1 and p.locator('[data-ntf-test]').count() == 0
    # task menu
    click(p, '[data-scr=now]'); assert p.locator('[data-tmenu]').count() > 0
    click(p, '[data-tmenu]'); assert p.locator('.ntc:not(.on) [data-ntc^="task:"] .ntc-none').count() == 1; click(p, '[data-ntc^="task:"]'); assert p.locator('[data-ntf-task][aria-pressed=false]').count() == 1
    click(p, '[data-ntf-task]', t=400)
    assert subs(p) in ([['task', {'lead': 15}]], [['task', {'at': '09:00'}]]), subs(p)
    assert p.evaluate("__mock.db.push_devices.length") == 1 and p.evaluate("__mock.db.push_devices[0].enabled")
    if subs(p)[0][1].get('lead'): click(p, '[data-ntf-lead="30"]', t=300); assert subs(p) == [['task', {'lead': 30}]], subs(p)
    else:
        p.fill('[data-ntf-at]', '07:30'); p.locator('[data-ntf-at]').dispatch_event('change'); p.wait_for_timeout(300)
        assert subs(p) == [['task', {'at': '07:30'}]], subs(p)
    shot(p, 'notify_menu')
    click(p, '.bl-x[data-close=tmenu]')
    # animal card bell
    click(p, '[data-scr=more]'); click(p, '[data-scr=animals]'); click(p, '.scroll [data-ani]')
    assert p.locator('.ntbell').count() == 0 and p.locator('.ntcardall .ntc-none').count() == 1  # no bell in the top bar: the row at the bottom
    click(p, '.ntcardall [data-ntc]'); assert p.locator('.ntcardall [data-ntf-ev]').count() == 3
    click(p, '[data-ntf-ev=rec]', t=300); assert ['an', {'ev': ['rec']}] in subs(p)
    click(p, '[data-ntf-ev=edit]', t=300); assert ['an', {'ev': ['rec', 'edit']}] in subs(p)
    click(p, '[data-ntf-once]'); assert p.locator('#toast').inner_text().strip(), 'empty text must be refused'
    p.fill('#ntftext', 'Zważyć'); click(p, '[data-ntf-once]', t=300)
    assert sum(1 for s in subs(p) if s[0] == 'once') == 1 and p.locator('.ntcardall .ntsub').count() == 1
    shot(p, 'notify_sheet')
    assert p.evaluate("st.scr") == 'card' and p.locator('.ntcardall .ntc.on').count() == 1 and p.inner_text('.ntcardall .ntc-names') == 'Ja'
    # the list
    click(p, '[data-scr=more]'); assert p.locator('[data-scr=ntf] em').inner_text() == '3'
    click(p, '[data-scr=ntf]')
    assert p.locator('.ntsub [data-ntf-del]').count() == 3, p.locator('.ntsub [data-ntf-del]').count()
    click(p, '[data-ntf-test]'); p.wait_for_timeout(3400); assert p.locator('.ntpush.on').count() == 1
    shot(p, 'notify_screen')
    p.locator('.ntpush button').click(); p.wait_for_timeout(250); assert p.evaluate("st.scr") in ('rcard', 'card'), p.evaluate("st.scr")
    p.go_back(); p.wait_for_timeout(300); assert p.evaluate("st.scr") == 'ntf'
    click(p, '.ntsub [data-ntf-del]', 2, t=300); assert len(subs(p)) == 2
    click(p, '[data-ntf-open]', 1); assert p.evaluate("st.scr") == 'card'
    click(p, '[data-scr=more]'); click(p, '[data-scr=ntf]')
    click(p, '[data-ntf-dev]', t=300); assert not p.evaluate("__mock.db.push_devices[0].enabled")
    assert p.locator('[data-ntf-test]').count() == 0
    # opened from a notification (?n=an:<id>)
    aid = p.evaluate("D.an.find(a => a.status !== 'out').id")
    p.evaluate("id => { NTF_OPEN = ['an', id]; render(); }", aid); p.wait_for_timeout(300)
    assert p.evaluate("st.scr") == 'card' and p.evaluate("st.ani") == aid
    assert p.evaluate("ntfLink('https://x/v2/?n=rec:' + 'a'.repeat(8) + '-aaaa-aaaa-aaaa-' + 'a'.repeat(12))") and not p.evaluate("ntfLink('https://x/v2/?n=evil:1')")
    # «Remind me» in the record card of a task and in the form that creates one
    rid = p.evaluate("taskCards().find(x => x.rx).rx.id")
    p.evaluate("id => go({scr: 'rcard', rec: id})", rid); p.wait_for_timeout(250)
    if not p.locator('.ntcard [data-ntf-task]').count(): click(p, '.ntcard [data-ntc]')
    assert p.locator('.ntcard [data-ntf-task]').count() == 1
    if p.locator('.ntcard [data-ntf-task][aria-pressed=true]').count(): click(p, '.ntcard [data-ntf-task]', t=400)
    n0 = len(subs(p)); click(p, '.ntcard [data-ntf-task]', t=400); assert len(subs(p)) == n0 + 1 and p.locator('.ntcard [data-ntf-task][aria-pressed=true]').count() == 1
    # the task in «Now» shows a bell while reminders are on
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(250)
    assert p.locator(f'.bl-task[data-trec="{rid}"] .ntmark:visible').count() == 1  # (the phone copy of «when» floats in the text — ux4 6)
    shot(p, 'notify_rcard')
    p.evaluate("go({scr: 'card', ani: D.an.find(a => a.status !== 'out' && !a.grp).id})"); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kind=tstart]')
    assert p.locator('.ntform:not(.on) [data-ntc][aria-expanded=false]').count() == 1 and not p.locator('[data-ntf-form]').count()
    click(p, '.ntform [data-ntc]'); assert p.locator('[data-ntf-form][aria-pressed=false]').count() == 1
    click(p, '[data-ntf-form]'); assert p.locator('[data-ntf-form][aria-pressed=true]').count() == 1
    p.fill('#medin', 'Notify test'); click(p, '[data-save]', t=600)
    p.wait_for_function("__mock.db.records.some(r => r.type === 'tstart' && r.f.drug === 'Notify test')")
    nid = p.evaluate("__mock.db.records.find(r => r.f.drug === 'Notify test').id")
    p.wait_for_function("id => __mock.db.notify_subs.some(s => s.kind === 'task' && s.target === id)", arg=nid)
    shot(p, 'notify_form')
    # only own rows
    p.evaluate("__mock.db.notify_subs.push({id: crypto.randomUUID(), user_id: 'someone-else', kind: 'an', target: 'x', opts: {ev: ['rec']}})")
    n1 = p.evaluate("NTF.subs.length"); p.evaluate("LOAD.ntf().then(render)"); p.wait_for_timeout(200); assert p.evaluate("NTF.subs.length") == n1
    assert not overflow(p), overflow(p)
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('Notifications passed: task reminder, card bell, one-time reminder, list, test push, delete, device off, own rows only.')
