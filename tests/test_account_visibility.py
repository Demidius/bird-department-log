from pathlib import Path

exec((Path(__file__).resolve().parent / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(browser)
    p.set_default_timeout(6000)
    p.emulate_media(color_scheme='dark')
    p.evaluate("go({scr:'users'})")
    click(p,'[data-uform=new]')
    assert p.locator('[data-uvisible]').get_attribute('aria-checked') == 'true'
    p.fill('[data-uin=name]', 'Technical')
    p.fill('[data-uin=login]', 'technical')
    p.fill('[data-uin=pass]', 'MockForTests123')
    click(p,'[data-uvisible]')
    click(p,'[data-usave]')
    p.locator('.credsh [data-ccclose]').first.click()
    uid = p.evaluate("[...D.prof.values()].find(x=>x.login==='technical').id")
    row = f'[data-uform="{uid}"]'
    def check(visible):
        assert p.evaluate("""id => {
          NTF.others = true;
          const q=D.prof.get(id);
          return [q.active,q.role,nameOf(id),q.show_in_lists,
            staffList().some(x=>x.id===id),ntfPeople(null).some(x=>x.id===id)];
        }""", uid) == [True,'staff','Technical',visible,visible,visible]
        assert p.locator(row).is_visible()
    check(False)
    click(p,row)
    assert p.locator('[data-uvisible]').get_attribute('aria-checked') == 'false'
    p.locator('[data-uvisible]').scroll_into_view_if_needed()
    shot(p,'visibility-phone')
    click(p,'[data-uvisible]')
    click(p,'[data-usave]',t=500)
    check(True)
    p.set_viewport_size({'width':1400,'height':860})
    p.wait_for_timeout(500)
    click(p,row)
    assert p.locator('.pc-det [data-uvisible]').count()==1
    click(p,'[data-uvisible]')
    shot(p,'visibility-pc')
    click(p,'[data-usave]',t=600)
    check(False)
    assert p.evaluate("""() => {
        newAdd({kind:'proc', fv:{by:['Technical',me]}});
        const names = buildF().by;
        return names[0]==='Technical' && names[1]===nameOf(me);
    }""")
    assert not [e for e in errors if 'fetching the script' not in e], errors
    browser.close()
