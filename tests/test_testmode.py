"""The test mode: switching, isolation, demo data of every kind, closed screens, species read only."""
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
SAVE = """JSON.stringify({db:__mock.db, users:__mock.users})"""
RESTORE = """const saved = JSON.parse(sessionStorage.getItem('test-backend') || 'null');
  if (saved) { Object.assign(db, saved.db); users.splice(0, users.length, ...saved.users); session = {user: {id: saved.users[0].id, email: saved.users[0].email, email_confirmed_at: now()}}; }
  window.addEventListener('pagehide', () => sessionStorage.setItem('test-backend', JSON.stringify({db: __mock.db, users: __mock.users})));
"""
REAL = "JSON.stringify(['collection','enclosures','records','drugs','species','change_log','app_settings'].map(t => __mock.db[t].filter(r => r.department !== 'test')))"
base_mock = mock
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    mock = base_mock.replace('window.supabase =', RESTORE + 'window.supabase =')
    p = page(b); p.set_default_timeout(8000)
    real = p.evaluate(REAL)
    n_real = p.evaluate("[D.an.length, D.rec.length, D.pl.length]")
    was = p.evaluate("go({scr:'species'})") or overflow(p)  # already there without the test mode
    # own switch in «Więcej» → the department fills itself on the first visit
    p.evaluate("go({scr:'more'})"); assert p.locator('#tmbar:not([hidden])').count() == 0; print('normal overflow:', was)
    with p.expect_navigation(): p.click('[data-tmself]')
    p.wait_for_function("typeof D !== 'undefined' && inTest() && D.rec.length > 50 && !st.tmBusy && D.ph.length === 5", timeout=20000)
    assert p.locator('#tmbar').inner_text().startswith('DZIAŁ TESTOWY')
    assert p.evaluate("[D.an, D.pl, D.rec, D.dr].every(l => l.length && l.every(x => x.department === 'test'))")
    assert p.evaluate(REAL) == real, 'real data changed by filling'
    missing = p.evaluate("Object.keys(KINDS).filter(k => !D.rec.some(r => r.k === k))"); assert missing == [], missing
    assert p.evaluate("D.mine.length === 1 && NTF.subs.length === 2 && D.tags.length === 3 && [...D.com.values()].flat().length === 2")
    assert p.evaluate("D.rec.every(r => r.at <= Date.now())")
    if os.environ.get('DEMO_DUMP'): pathlib.Path(os.environ['DEMO_DUMP']).write_text(p.evaluate("JSON.stringify({me, sp: [...D.sp.values()].map(s => [s.id, s.latin]), d: demoData()})"))
    # every screen and every record card renders, phone and computer, light and dark, three languages
    for w, h in [(390, 844), (1280, 800)]:
        p.set_viewport_size({"width": w, "height": h}); p.wait_for_timeout(200)
        for scr in ['now', 'status', 'logs', 'cal', 'more', 'animals', 'places', 'species', 'gaps', 'archive', 'drugs']:
            p.evaluate("s => go({scr: s})", scr); p.wait_for_timeout(120)
            o = [x for x in overflow(p) if x not in was]; assert not o, (w, scr, o); shot(p, f'tm_{w}_{scr}')
        p.evaluate("for (const l of ['pl', 'ru', 'en']) { lang = l; for (const r of D.rec) go({scr: 'rcard', rec: r.id}); for (const a of D.an) go({scr: 'card', ani: a.id}); for (const x of D.pl) go({scr: 'pcard', plc: x.id}); } lang = 'pl'; render()")
        p.evaluate("go({scr:'card', ani: D.an[5].id})"); p.wait_for_timeout(200); shot(p, f'tm_{w}_card')
    p.set_viewport_size({"width": 390, "height": 844})
    # closed: change log, accounts, feedback, reports, settings, species editing
    p.evaluate("go({scr:'more'})"); p.wait_for_timeout(100)
    for s in ['[data-scr="clog"]', '[data-scr="users"]', '[data-scr="feedback"]', '[data-scr="reports"]', '[data-msheet="look"]']: assert p.locator(s + ' >> visible=true').count() == 0, s
    for s in ['clog', 'users', 'feedback', 'reports']: p.evaluate("s => go({scr: s})", s); assert p.evaluate("st.scr") == 'more', s
    p.evaluate("go({scr:'species'})"); assert p.locator('[data-edform="sp"] >> visible=true').count() == 0
    p.evaluate("go({scr:'scard', sp: [...D.sp.keys()][0]})"); shot(p, 'tm_species'); assert p.locator('[data-edform="sp"] >> visible=true').count() == 0 and p.locator('label:has([data-upload]) >> visible=true').count() == 0
    assert p.evaluate("putSpecies([...D.sp.keys()][0], {note: 'x'}).then(() => 'ok', e => e.code)") == '42501'
    assert p.evaluate("callAdmin({action: 'update', id: me, display_name: 'x'}).then(() => 'ok', e => e.appCode)") == 'test_mode'
    # a record added by hand stays in the department; «fill in again» removes it
    p.evaluate("addRecord('obs', D.an[0].name, D.an[0].species_id, {tone: 0}, 'MANUAL', Date.now())"); p.wait_for_timeout(100)
    assert p.evaluate("__mock.db.records.find(r => r.note === 'MANUAL').department") == 'test'
    n = p.evaluate("D.rec.length"); p.evaluate("go({scr:'more'})"); click(p, '[data-tmfill]'); click(p, '[data-cf="yes"]')
    p.wait_for_function("!st.tmBusy && D.rec.length === %d && D.ph.length === 5" % (n - 1), timeout=20000)
    assert p.evaluate("__mock.files.size") == 10, 'old pictures must be deleted'
    assert p.evaluate(REAL) == real, 'real data changed in the test mode'
    # back to the normal mode: the real data, nothing of the test department
    with p.expect_navigation(): p.click('[data-tmself]')
    p.wait_for_function("typeof D !== 'undefined' && myProfile && !inTest() && st.gate === 'app'")
    assert p.evaluate("[D.an.length, D.rec.length, D.pl.length]") == n_real and p.evaluate("D.mine.length + NTF.subs.length") == 0
    assert p.locator('#tmbar:not([hidden])').count() == 0
    # another account's switch
    p.evaluate("go({scr:'users'})"); click(p, '[data-uform="new"]')
    p.fill('[data-uin="name"]', 'Tester'); p.fill('[data-uin="login"]', 'tester1'); p.fill('[data-uin="pass"]', 'test-password-123')
    click(p, '[data-utest]'); shot(p, 'tm_account'); click(p, '[data-usave]')
    assert p.evaluate("__mock.db.profiles.find(x => x.login === 'tester1').test_mode") is True
    p.evaluate("st.ucred = null; render()"); p.wait_for_selector('.tmtag'); assert p.evaluate("ntfPeople('ptaszarnia').length") == 0
    pid = p.evaluate("__mock.db.profiles.find(x => x.login === 'tester1').id")
    click(p, f'[data-uform="{pid}"]'); click(p, '[data-utest]'); click(p, '[data-usave]')
    assert p.evaluate("__mock.db.profiles.find(x => x.login === 'tester1').test_mode") is False
    errs = [e for e in errors if 'fetching the script' not in e]; assert not errs, errs[:5]
    print('test mode OK')
