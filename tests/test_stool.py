import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])


with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    p.set_default_timeout(4000)
    aid = p.evaluate("D.an.find(a=>a.status!=='out'&&!a.grp&&!wcPoints(a).length).id")
    p.evaluate("id=>go({scr:'card',ani:id})",aid)
    assert p.locator('.wcnone [data-wg-new]').count()==1
    shot(p,'stool_weight')
    p.emulate_media(color_scheme="dark")
    p.set_viewport_size({"width":320,"height":700})
    p.wait_for_timeout(250)
    shot(p,"stool_320")
    p.set_viewport_size({"width":390,"height":844})
    click(p,'[data-add=an]'); click(p,'[data-plg=health]')
    click(p,'[data-fv=pk][data-i="4"]')
    shot(p,'stool_plan')
    p.fill('[data-in="fv.s"]',p.evaluate('ymd(dPlus(today0(),-35))'))
    click(p,'[data-save]',t=600)
    p.evaluate("go({scr:'now'})")
    shot(p,'stool_now')
    assert p.locator('[data-delay]').count()==1, (errors,p.evaluate("D.rec.filter(r=>r.k==='plan')"))
    p.evaluate("go({scr:'rcard',rec:D.rec.find(r=>r.k==='plan').id})")
    assert p.locator("[data-plend]").count()
    p.evaluate("go({scr:'now'})")
    click(p,'[data-delay]')
    shot(p,'stool_delay')
    assert p.input_value('[data-in="fv.to"]') == p.evaluate('ymd(dPlus(today0(),1))')
    p.fill('[data-in="fv.to"]',p.evaluate('ymd(dPlus(today0(),4))'))
    p.fill('[data-in=note]','Kontrola')
    click(p,'[data-save]',t=600)
    assert not p.locator('[data-delay]').count()
    assert p.evaluate("""() => {
      const r=D.rec.find(r=>r.k==='plan'),a=plAnis(r)[0];
      return D.rec.some(x=>x.k==='stool_delay'&&x.note==='Kontrola') &&
        !stoolState(r,a,dPlus(today0(),3)).overdue && stoolState(r,a,dPlus(today0(),4)).overdue;
    }""")
    p.set_viewport_size({'width':1400,'height':900})
    p.wait_for_timeout(400)
    p.evaluate("D.rec=D.rec.filter(r=>r.k!=='stool_delay');render()")
    click(p,'[data-stool]:not([data-delay])')
    shot(p,'stool_pc')
    assert p.locator('.pc-det [data-save]').count(), errors
    click(p,'[data-save]',t=600)
    assert p.evaluate("D.rec.some(r=>r.k==='stool') && !stoolTasks(D.rec.find(r=>r.k==='plan')).length")
    assert p.evaluate("""() => {
      const a = plAnis(D.rec.find(r=>r.k==='plan'))[0];
      const plan = {id:'sample',f:{s:'2028-01-02',gap:1,gapUnit:2}};
      D.rec = [{k:'stool',bird:a.name,id:'early',at:pDay('2028-01-31'),f:{}},
        {k:'stool',bird:'other',at:pDay('2028-02-14'),f:{}},
        {k:'stool_delay',bird:a.name,at:pDay('2028-01-30'),f:{cycle:'start',parentPlan:'sample',to:'2028-04-04'}}];
      const state = d => stoolState(plan,a,pDay(d));
      return state('2028-02-29').due===pDay('2028-02-29') &&
        !state('2028-02-29').overdue && state('2028-03-01').overdue;
    }""")
    assert not [e for e in errors if 'fetching the script' not in e], errors
    b.close()
