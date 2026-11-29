# settings.js: site settings (admin): one colour for species names (default orange), enclosures, drugs everywhere and calendar counters, saved for everyone. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    col = lambda sel: p.evaluate(f"(() => {{ const e = document.querySelector('{sel}'); return e ? getComputedStyle(e).color : null; }})()")
    click(p, "[data-scr=logs]"); print("default species colour (orange c2410c = rgb(194, 65, 12)):", col('.bl-rec .spn'))
    print("unified:", p.evaluate("(() => { const c = s => [...new Set([...document.querySelectorAll(s)].map(e => getComputedStyle(e).color))]; return [c('.nm-sp, .spn'), c('.nm-pl'), c('.nm-dr')]; })()"))
    p.evaluate("go({scr: 'card', ani: D.an.find(a => !a.grp).id})"); p.wait_for_timeout(250)
    print("animal card names:", p.evaluate("[document.querySelectorAll('.nm-sp').length > 0, document.querySelectorAll('.nm-pl').length > 0, !!document.querySelector('input .nmc, textarea .nmc')]")); shot(p, 'set_card_names')
    # «In the same enclosure» folds: closed by default, one state for all cards, per user
    vis = lambda: p.evaluate("(() => { const l = document.querySelector('.matesl'); return l ? !l.hidden : null; })()")
    print("mates default open:", vis()); click(p, '[data-matesfold]'); print("after tap:", vis())
    p.evaluate("go({scr: 'card', ani: D.an.filter(a => !a.grp)[5].id})"); p.wait_for_timeout(200); print("other card open:", vis()); shot(p, 'set_mates_open')
    click(p, '[data-matesfold]'); p.evaluate("go({scr: 'card', ani: D.an.find(a => !a.grp).id})"); p.wait_for_timeout(200); print("closed everywhere:", vis(), "| key:", p.evaluate("Object.keys(localStorage).filter(k => k.startsWith('v2mates-')).map(k => k === 'v2mates-' + me)"))
    click(p, "[data-scr=cal]"); p.wait_for_timeout(200); shot(p, 'set_cal_default')
    click(p, "[data-scr=more]"); print("admin row:", p.locator('[data-msheet=look]').count())
    click(p, '[data-msheet=look]', t=300); shot(p, 'set_sheet')
    click(p, '[data-lk=sp][data-lv=violet]'); click(p, '[data-lk=expIcon][data-lv=red]')
    p.locator('[data-lkc=recNum]').evaluate("i => { i.value = '#123456'; i.dispatchEvent(new Event('change', {bubbles: true})); }"); p.wait_for_timeout(150)
    print("preview own colour:", p.locator('.lkc.own.on').count()); shot(p, 'set_sheet_changed')
    click(p, '[data-looksave]', t=500); print("saved:", p.evaluate("JSON.stringify(__mock.db.app_settings.map(r => [r.key, r.value]))"), "| sheet closed:", p.locator('.lksh').count())
    click(p, "[data-scr=logs]"); print("species now violet (6a3fb5):", col('.bl-rec .spn'))
    # second save updates the same row
    click(p, "[data-scr=more]"); click(p, '[data-msheet=look]', t=300); click(p, '[data-lookreset]'); click(p, '[data-looksave]', t=500)
    print("after defaults:", p.evaluate("__mock.db.app_settings.length"), p.evaluate("__mock.db.app_settings[0].value.sp"))
    # back button closes the window
    click(p, '[data-msheet=look]', t=300); p.go_back(); p.wait_for_timeout(200); print("back closes:", p.locator('.lksh').count(), p.evaluate("st.scr"))
    # staff: no row, cannot write
    p.evaluate("__mock.db.profiles[0].role = 'staff'; myProfile.role = 'staff'; render()"); p.wait_for_timeout(100)
    print("staff row:", p.locator('[data-msheet=look]').count(), "| staff write:", p.evaluate("sb.from('app_settings').update({value: {sp: 'red'}}).eq('key', 'look').select().then(r => r.data.length)"))
    # dark theme keeps contrast
    p.evaluate("store.set('v2theme', 'dark'); applyTheme(); LOOK = {sp: 'orange'}; lookApply(); go({scr: 'logs'})"); p.wait_for_timeout(200)
    print("dark orange (fb923c = rgb(251, 146, 60)):", col('.bl-rec .spn'))
    # computer
    q = page(b, 1360, 800); q.evaluate("go({scr: 'more'})"); q.wait_for_timeout(200); click(q, '[data-msheet=look]', t=300); shot(q, 'set_pc')
    print("pc sheet:", q.locator('.lksh').count())
    print("ERRORS:", [e for e in errors if 'fetching the script' not in e])
    b.close()
