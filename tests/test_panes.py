"""Desktop panes reuse the mobile controls without duplicating them."""
from pathlib import Path
exec(Path(__file__).with_name('test_newui.py').read_text().split('with sync_playwright() as pw:')[0])
html = re.sub(r'<script>if .*?serviceWorker.*?</script>', '', html)
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(b,1366,768)
    p.set_default_timeout(5000)
    def check(name,selector):
        p.wait_for_timeout(150)
        p.wait_for_selector('.pc-det '+selector)
        shot(p,'panes-'+name)
        assert not p.locator('.scrim,.repscrim').count()
        r=p.locator('.pc-det '+selector).first.bounding_box()
        l=p.locator('.pc-list').bounding_box()
        assert r['x']>=l['x']+l['width']-1 and r['x']+r['width']<=p.viewport_size['width']+1, r
    p.evaluate("""() => {
      __mock.db.feedback_tasks.push({id:crypto.randomUUID(), created_by:me, created_at:new Date().toISOString(),kind:'idea',status:'working',body:'Test'});
      go({scr:'feedback'})
    }""")
    p.wait_for_selector('[data-thread]')
    click(p,'[data-thread]')
    check('feedback','.fb-panel')
    assert not p.locator('.pc-list .fb-panel').count()
    p.fill('.fb-reply textarea','Hello')
    click(p,'[data-pane-close]')
    click(p,'[data-thread]')
    assert p.input_value('.fb-reply textarea')=='Hello'
    click(p,'[data-fb-add]')
    check('new','.fb-create')
    p.evaluate("go({scr:'exp'})")
    check('export','.exwrap')
    click(p,'[data-exset=log]')
    click(p,'[data-expdf]')
    check('pdf','.repv')
    click(p,'[data-exset=an]')
    assert p.locator('.pc-det .exwrap').count()
    click(p,'[data-repf]')
    check('report','.repm')
    click(p,'[data-repfclose]')
    p.evaluate("go({scr:'reports'})")
    click(p,'[data-rpnew]')
    check('email','.rpsh')
    p.fill('#rpemail','test@example.com')
    click(p,'[data-rpinventory]')
    assert p.input_value('#rpemail')=='test@example.com'
    click(p,'[data-rpclose]')
    p.evaluate("go({scr:'drugs'})")
    click(p,'[data-dname]')
    check('drug','.bl-sheet')
    assert p.locator('.pc-list .pcsel').count()
    p.fill('[data-din=name]','Demo')
    p.evaluate("document.querySelector('.pc-det .shbody').scrollTop=120")
    p.evaluate("render()")
    assert p.evaluate("document.querySelector('.pc-det .shbody').scrollTop")>0
    assert p.evaluate("document.querySelector('.pc-list .scroll').scrollTop")==0
    click(p,'[data-dchip=form]')
    assert p.input_value('[data-din=name]')=='Demo'
    for w,h in [(1000,650),(1920,1080),(820,1180),(390,844)]:
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(450)
        if w>=1000: check(str(w),'.bl-sheet')
        else: assert p.locator('.scrim[data-dclose]').count()
        assert p.input_value('[data-din=name]')=='Demo'
    assert not errors, errors
    print('OK desktop panes')
