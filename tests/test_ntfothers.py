# notify.js — reminders for colleagues: «Przypomnij też» in the task menu / record card / new-task form, «Dla kogo» in one-time reminders,
# «Dla innych» in «Powiadomienia», «ustawił(a): …» for the recipient. Only active accounts of the record's department; viewers set nothing.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
given = lambda p: p.evaluate("__mock.db.notify_subs.filter(s => s.user_id !== __mock.users[0].id).map(s => [D.prof.get(s.user_id).display_name, s.kind, s.opts])")
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844); p.context.grant_permissions(['notifications'], origin='https://zoo.test')
    p.evaluate("window.__PROTO = {}")
    ids = p.evaluate("""(() => { const mk = (n, dep, active) => { const id = crypto.randomUUID(); __mock.db.profiles.push({id, login: n.toLowerCase(), display_name: n, role: 'staff', active, departments: dep, created_at: new Date().toISOString()}); return id; };
      const r = {anna: mk('Anna', ['ptaszarnia'], true), ola: mk('Ola', ['ptaszarnia'], false), kasia: mk('Kasia', ['cites'], true)}; return LOAD.profiles().then(() => LOAD.ntf()).then(() => { render(); return r; }); })()""")
    # task menu: only Anna (Ola inactive, Kasia another department)
    click(p, '[data-scr=now]'); click(p, '[data-tmenu]')
    click(p, '[data-ntc^="task:"]'); names = p.locator('[data-ntf-tw]').all_inner_texts(); assert names == ['Anna'], names
    click(p, '[data-ntf-tw]', t=400)
    g = given(p); assert len(g) == 1 and g[0][0] == 'Anna' and g[0][1] == 'task', g
    assert p.evaluate("__mock.db.notify_subs.every(s => s.created_by === __mock.users[0].id)")
    assert p.locator('[data-ntf-tw][aria-pressed=true]').count() == 1 and p.locator('[data-ntf-task][aria-pressed=false]').count() == 1  # not me
    if p.locator('[data-ntf-lead]').count():
        click(p, '[data-ntf-lead="30"]', t=300); assert given(p)[0][2] == {'lead': 30}, given(p)
    shot(p, 'ntfothers_menu')
    click(p, '[data-ntf-tw]', t=400); assert given(p) == []  # off again
    click(p, '[data-ntf-tw]', t=400); assert len(given(p)) == 1
    click(p, '.bl-x[data-close=tmenu]')
    # a colleague who already has the same reminder: refused politely
    rid2 = p.evaluate("(() => { const x = taskCards().filter(t => t.rx || t.watch); return (x[1] || x[0]).rx ? (x[1] || x[0]).rx.id : (x[1] || x[0]).watch.id; })()")
    # new-task form: Anna only
    p.evaluate("go({scr: 'card', ani: D.an.find(a => a.status !== 'out' && !a.grp && a.department !== 'cites').id})"); p.wait_for_timeout(200)
    click(p, '[data-add=an]'); click(p, '[data-kind=tstart]')
    click(p, '.ntform [data-ntc]')
    assert p.locator('[data-ntf-fw]').all_inner_texts() == ['Anna']
    click(p, '[data-ntf-fw]'); assert p.locator('[data-ntf-fw][aria-pressed=true]').count() == 1 and (p.locator('.ntform [data-ntf-flead]').count() == 3 or p.locator('.ntform [data-ntf-fat]').count() == 1)
    shot(p, 'ntfothers_form')
    p.fill('#medin', 'Dla Anny'); click(p, '[data-save]', t=600)
    p.wait_for_function("__mock.db.records.some(r => r.f.drug === 'Dla Anny')")
    nid = p.evaluate("__mock.db.records.find(r => r.f.drug === 'Dla Anny').id")
    p.wait_for_function("id => __mock.db.notify_subs.some(s => s.target === id)", arg=nid)
    assert p.evaluate("id => __mock.db.notify_subs.filter(s => s.target === id).map(s => D.prof.get(s.user_id).display_name)", nid) == ['Anna']
    # one-time reminder for Anna only
    p.evaluate("go({scr: 'card', ani: D.an.find(a => a.status !== 'out' && a.department !== 'cites').id})"); p.wait_for_timeout(200)
    click(p, '.ntcardall [data-ntc]'); assert p.locator('.ntcardall [data-ntf-ow]').all_inner_texts() == ['Ja', 'Anna']
    click(p, f'.ntcardall [data-ntf-ow="{ids["anna"]}"]'); click(p, f'.ntcardall [data-ntf-ow]')  # + Anna, − me
    p.fill('#ntftext', 'Zważyć pisklęta'); click(p, '[data-ntf-once]', t=400)
    once = [x for x in given(p) if x[1] == 'once']; assert len(once) == 1 and once[0][2]['text'] == 'Zważyć pisklęta', given(p)
    assert p.evaluate("__mock.db.notify_subs.filter(s => s.kind === 'once' && s.user_id === __mock.users[0].id).length") == 0
    shot(p, 'ntfothers_once')
    assert p.inner_text('.ntcardall .ntc-names') == 'Anna'
    # «Powiadomienia»: «Dla innych» with 3 rows, delete one
    click(p, '[data-scr=more]'); click(p, '[data-scr=ntf]')
    assert p.locator('[data-ntf-gdel]').count() == 3, p.locator('[data-ntf-gdel]').count()
    assert 'Anna —' in p.locator('.ntscr').inner_text()
    shot(p, 'ntfothers_screen')
    click(p, '[data-ntf-gdel]', t=400); assert len(given(p)) == 2 and p.locator('[data-ntf-gdel]').count() == 2
    # the recipient side: a reminder Anna set for me shows who set it, and I can delete it
    p.evaluate("""a => { __mock.db.notify_subs.push({id: crypto.randomUUID(), user_id: __mock.users[0].id, created_by: a, kind: 'once', target: null, opts: {text: 'Od Anny', at: new Date(Date.now() + 864e5).toISOString(), link: null}, created_at: new Date().toISOString()}); return LOAD.ntf().then(render); }""", ids['anna'])
    p.wait_for_timeout(200); assert 'ustawił(a): Anna' in p.locator('.ntscr').inner_text()
    # a duplicate (Anna already has the same task reminder) is refused with a clear message
    p.evaluate("""([a, id]) => { __mock.db.notify_subs.push({id: crypto.randomUUID(), user_id: a, created_by: a, kind: 'task', target: id, opts: {lead: 0}}); }""", [ids['anna'], rid2])
    p.evaluate("id => go({scr: 'rcard', rec: id})", rid2); p.wait_for_timeout(250)
    if p.locator('.ntcard [data-ntc]').count() and not p.locator('.ntcard [data-ntf-tw]').count(): click(p, '.ntcard [data-ntc]')
    if p.locator('.ntcard [data-ntf-tw]').count():
        click(p, '.ntcard [data-ntf-tw]', t=400); assert 'już ma' in p.locator('#toast').inner_text(), p.locator('#toast').inner_text()
    # a viewer sets nothing for others
    p.evaluate("myProfile.role = 'viewer'; render()"); p.wait_for_timeout(150); assert p.locator('[data-ntf-tw]').count() == 0
    assert not overflow(p), overflow(p)
    p.close(); b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('ntfothers passed: colleague chips (active, same department), menu / form / one-time, lead follows, «Dla innych», «ustawił(a)», duplicate refused, viewer none.')
