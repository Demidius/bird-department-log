import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(browser)
    import base64
    png = base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=")
    p.route("https://zoo.test/*.jpg", lambda route: route.fulfill(status=200, content_type="image/png", body=png))
    p.evaluate("""() => {
      const a = D.an[0], place = plByName(anEncl(a)), path = n => me + '/' + n + '.jpg';
      window.pid1 = crypto.randomUUID(); window.pid2 = crypto.randomUUID(); window.otherid = crypto.randomUUID();
      for (const [id,owner_type,owner_id,n,day] of [[pid1,'bird',a.id,'one',1],[pid2,'bird',a.id,'two',2],[otherid,'encl',place.id,'three',3]]) {
        const path1 = path(n), row = {id,owner_type,owner_id,path:path1,created_by:me,created_at:new Date(Date.now()+day*864e5).toISOString(),pos:{x:50,y:50,z:1}};
        D.ph.push(row); __mock.db.photos.push({...row}); urls.set(thumbOf(path1),'https://zoo.test/'+n+'.jpg'); urls.set(path1,'https://zoo.test/'+n+'.jpg'); urlAt.set(path1,Date.now()); urlAt.set(thumbOf(path1),Date.now());
      }
      window.anid=a.id; go({scr:'card',ani:a.id});
    }""")
    p.wait_for_timeout(200)
    assert p.evaluate("avAnimal(anById(anid)).endsWith('two.jpg')")
    assert p.evaluate("(() => {const a=photosFor('an', anid); return document.querySelector('.phcover').closest('[data-ph]').dataset.ph == a.findIndex(x=>x.p?.id===pid2)})()")
    p.evaluate("st.ph=photosFor('an', anid).findIndex(x => x.p?.id===pid1);render()")
    p.locator('[data-phcover]').click()
    p.wait_for_timeout(100)
    assert p.evaluate("avAnimal(anById(anid)).endsWith('one.jpg')")
    assert p.evaluate("(() => {const a=photosFor('an', anid); return document.querySelector('.phcover').closest('[data-ph]').dataset.ph == a.findIndex(x=>x.p?.id===pid1)})()")
    p.evaluate("st.ph=-1;st.gal=true;render()")
    assert p.locator('.phcover').count() == 2
    assert p.locator('.ph[aria-label*="okładce"]').count() == 2
    assert p.evaluate("D.ph.find(x=>x.id===pid1).pos.coverAt > 0")
    p.evaluate("frSave({t:'ph',id:pid1,x:40,y:30,z:2})")
    assert p.evaluate("D.ph.find(x=>x.id===pid1).pos.coverAt > 0")
    p.evaluate("st.ph=photosFor('an', anid).findIndex(x => x.p?.id===otherid);render()")
    assert p.locator('[data-phdelete]').count()==0
    assert p.locator('[data-phcover]').count()==0
    p.evaluate("st.ph=photosFor('an', anid).findIndex(x => x.p?.id===pid1);render()")
    p.locator('[data-phdelete]').click()
    p.locator('.cfbox [data-cf=yes]').click()
    p.wait_for_timeout(200)
    assert p.evaluate("!D.ph.some(x=>x.id===pid1) && !__mock.db.photos.some(x=>x.id===pid1)")
    assert p.evaluate("avAnimal(anById(anid)).endsWith('two.jpg')")
    assert p.locator('.phcover').count() == 2
    assert p.evaluate("[...document.querySelectorAll('.phcover')].every(e => photosFor('an', anid)[e.closest('[data-ph]').dataset.ph].p.id === pid2)")
    assert not [e for e in errors if 'fetching the script' not in e], errors
    p.close()
    browser.close()
print('Photo selection, frame preservation, deletion and owner isolation passed')
