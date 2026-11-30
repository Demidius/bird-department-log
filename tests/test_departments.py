"""Exercise department visibility, account grants, and independent events in the v2 UI."""
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(browser)
    p.set_default_timeout(5000)
    p.evaluate("go({scr:'more'})")
    assert p.locator('[data-department-filter]').count() == 0
    p.evaluate("go({scr:'animals'})")
    assert p.locator('.department-badge').count() == 0
    p.evaluate("go({scr:'users'})")
    click(p, '[data-uform="new"]')
    assert p.locator('[data-user-department]').count() == 2
    click(p, '[data-user-department="ptaszarnia"]')
    click(p, '[data-user-department="cites"]')
    p.fill('[data-uin="name"]', 'CITES staff')
    p.fill('[data-uin="login"]', 'cites.test')
    p.fill('[data-uin="pass"]', 'test-password-123')
    click(p, '[data-usave]')
    assert p.evaluate("__mock.db.profiles.find(x=>x.login==='cites.test').departments") == ['cites']
    p.close()
    pre = """(() => {
      const m=__mock.users[0];
      __mock.db.profiles.push({id:m.id, login:m.email, display_name:'Admin', role:'admin', active:true, departments:['ptaszarnia','cites']});
      __mock.db.enclosures.push({id:crypto.randomUUID(),name:'CITES test',kind:'building',department:'cites',active:true,names:[]});
    })()"""
    p = page(browser, pre=pre)
    p.set_default_timeout(5000)
    p.evaluate("go({scr:'places'})")
    assert p.locator('.department-badge').count() >= 2
    p.evaluate("go({scr:'more'})")
    assert p.locator('[data-department-filter][aria-pressed="true"]').count() == 2
    p.evaluate("newAdd({step:'form', kind:'dept', target:'dept'}); render()")
    click(p, '[data-form-department="cites"]')
    p.fill('[data-in="note"]', 'CITES internal')
    click(p, '[data-save]')
    assert p.evaluate("D.rec.find(r=>r.note==='CITES internal').department") == 'cites'
    p.evaluate("go({scr:'logs'})")
    assert p.locator('.bl-rec', has_text='CITES internal').locator('.department-badge').inner_text() == 'CITES'
    p.evaluate("go({scr:'more'})")
    # Persist only this test's in-memory backend across the application's real reloads.
    snapshot = """window.addEventListener('pagehide', () => sessionStorage.setItem('test-backend',
      JSON.stringify({db:__mock.db, users:__mock.users, id:__mock.users[0].id})))"""
    restore = """const saved = JSON.parse(sessionStorage.getItem('test-backend'));
      if (saved) {
        Object.assign(db,saved.db); users.splice(0,users.length,...saved.users);
        session={user:{id:saved.id,email:saved.users[0].email,email_confirmed_at:now()}};
      }
    """
    next_mock = mock.replace('window.supabase =', restore + snapshot + '; window.supabase =')
    p.route('https://zoo.test/mock.js', lambda route: route.fulfill(content_type='application/javascript', body=next_mock))
    p.evaluate(snapshot)
    for pressed in ['false','true']:
        with p.expect_navigation():
            p.click('[data-department-filter="cites"]')
        p.wait_for_selector(f'[data-department-filter="cites"][aria-pressed="{pressed}"]')
        assert p.evaluate("D.rec.some(r => r.note === 'CITES internal')") == (pressed == 'true')
        assert p.evaluate("D.pl.some(r => r.name === 'CITES test')") == (pressed == 'true')
        assert p.evaluate("D.sp.size") > 0
    browser.close()
    print('Department interface checks passed')
