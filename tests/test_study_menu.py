# Phone study navigation uses the same fixed grid at both depths.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

def grid(p, count):
    tiles = p.locator('.rs-tile')
    assert tiles.count() == count
    sizes = tiles.evaluate_all('''tiles => tiles.map(t => {
      const r=t.getBoundingClientRect(), badge=t.querySelector('span').getBoundingClientRect();
      return [r.width,r.height,badge.width,badge.height,r.bottom,t.scrollHeight-t.clientHeight,t.scrollWidth-t.clientWidth];
    })''')
    nav = p.locator('.bl-nav').bounding_box()
    for row in sizes:
        assert all(abs(a-b)<1 for a,b in zip(row[:4],sizes[0][:4])), sizes
        assert row[4] <= nav['y'] and max(row[5:])<=1, (nav,sizes)
    assert not overflow(p), overflow(p)
    return sizes[0][:4]

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(b)
    p.set_default_timeout(5000)
    p.evaluate("""async () => {
      const own = {department:'ptaszarnia',created_by:me,created_at:new Date().toISOString()};
      const id=uuid(), a=D.an.find(a=>!a.grp && a.status!=='out'), day=ymd(Date.now());
      __mock.db.studies.push({...own,id,kind:'feeding',name:'Wyspiarek złotopierśny 25.12.26',unit:'ml',note:'',status:'active'});
      __mock.db.study_animals.push({...own,id:uuid(),study_id:id,animal_id:a.id,animal_name:a.name,day1:day,day1_no:1});
      __mock.db.study_plans.push({...own,id:uuid(),study_id:id,day_from:day,day_to:day,times:['07:00','13:30'],amounts:[4,6],lead:0,remind:[me]});
      for (const t of ['studies','study_animals','study_plans']) await LOAD[t]();
      go({scr:'rscard', rsId:id});
    }""")
    for lang,w,h in [('pl',320,568),('ru',390,844),('en',448,920)]:
        p.set_viewport_size({'width':w,'height':h})
        p.evaluate("l=>{lang=l; render()}",lang)
        p.wait_for_timeout(240)
        dims = grid(p,8)
        shot(p, 'study_'+lang)
        click(p, '.rs-tile[data-v=planmenu]')
        assert grid(p,4)==dims, dims
        shot(p, 'plan_'+lang)
        click(p, '.rs-return')
        p.wait_for_selector('.rs-tile[data-v=planmenu]')
    for key,sel in [('chart','.rsplot'),('days','.rssec'),('food','.rssec'),('notes','[data-rs=note]')]:
        p.evaluate("k=>store.set(rsShutKey(k),'0')",key)
        click(p, '.rs-tile[data-v='+key+']')
        p.wait_for_selector(sel)
        p.go_back()
        p.wait_for_selector('.rs-mobile')
    click(p, '.rs-tile[data-rs=weigh]')
    assert p.locator('[data-rsc=given]').count()==0
    p.fill('[data-rsc=weight]','32')
    click(p, '[data-rs=esave]',t=500)
    assert p.evaluate("__mock.db.study_entries.map(e=>[e.weight_g,e.given])")==[[32,None]]
    click(p, '.rs-tile[data-ani]')
    assert p.evaluate("st.scr")=='card'
    p.go_back()
    click(p, '.rs-tile[data-v=planmenu]')
    click(p, '.rs-tile[data-v=plan]')
    p.wait_for_selector('.rsplan')
    p.go_back()
    for key in ['portion','change']:
        click(p, '.rs-tile[data-rsp='+key+']')
        assert p.evaluate("st.rsp.id===D.rsp[0].id")
        click(p, 'button[data-rsp=close]')
    click(p, '.rs-tile[data-rsp=tomorrow]')
    assert p.evaluate("!st.rsp.id && st.rsp.one && st.rsp.from===ymd(rsMs(ymd(Date.now()))+DAY) && D.rsp.length===1")
    assert p.input_value('#rspa1')=='6'
    p.fill('#rspa1','7')
    click(p, '[data-rsp=save]',t=500)
    assert p.evaluate("__mock.db.study_plans.map(x=>x.amounts)")==[[4,6],[4,7]]
    click(p, '.rs-tile[data-rsp=tomorrow]')
    click(p, '[data-rsp=save]')
    assert p.inner_text('#ferr') and p.evaluate('D.rsp.length')==2
    click(p, 'button[data-rsp=close]')
    click(p, '.rs-tile[data-rsp=change]')
    assert p.locator('.rspl[data-rsp=change]').count()==2
    p.go_back()
    click(p, '.rs-return')
    p.evaluate("D.rs[0].status='done';render()")
    assert p.locator('[data-rs=add],[data-rs=weigh],[data-v=planmenu]').count()==0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
