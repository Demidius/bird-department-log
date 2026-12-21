# Private notes and note reminders (mynotes.js): «Tylko dla mnie» stores the note in my_notes (only the author reads it), no photos,
# lock in the journal, no comments, left out of printed documents; «Przypomnij» → a card in «Teraz» for the author until «Gotowe».
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"]); p = page(b, 390, 844)
    a0 = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp).id"); p.evaluate("id => go({scr: 'card', ani: id})", a0); p.wait_for_timeout(300)
    p.locator('[data-add=an]').first.click(); p.wait_for_timeout(200)
    p.locator('[data-kwcat=health]').click(); p.wait_for_timeout(150)
    p.locator('.kwopen [data-kind=hnote]').click(); p.wait_for_timeout(200)
    assert p.locator('[data-myp]').count() == 1 and p.locator('[data-myrem]').count() == 0 and p.locator('[data-myopen=rem]').count() == 1
    click(p, '[data-myopen=rem]', t=150); assert p.locator('[data-myrem]').count() == 4; click(p, '[data-myopen=rem]', t=150); assert p.locator('.mypanel').count() == 0
    assert p.locator('[data-fphoto]').count() >= 1
    click(p, '[data-myp="1"]', t=150); assert p.locator('[data-fphoto]').count() == 0, 'no photos for a private note'
    click(p, '[data-myopen=rem]', t=150); click(p, '[data-myrem="3"]', t=150); assert p.locator('.mypanel').count() == 0 and p.locator('[data-myopen=rem].on').count() == 1
    shot(p, 'mynotes-form')
    p.fill('textarea[data-in=note]', 'Sekretna notatka 123'); click(p, '[data-save]', t=600)
    r = p.evaluate("D.rec.find(r => r.note === 'Sekretna notatka 123')")
    assert r and r['mine'] and r['k'] == 'hnote' and r['f']['priv'] == 1 and r['f']['rem'] == p.evaluate("euDay(3)"), r
    assert p.evaluate("__mock.db.my_notes.length") == 1 and not p.evaluate("__mock.db.records.some(x => x.note === 'Sekretna notatka 123')")
    assert not p.evaluate("__mock.db.change_log.some(x => JSON.stringify(x).includes('Sekretna'))")
    # not due yet → nothing in «Teraz»; due today → card; «Gotowe» → gone
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300); assert p.locator('.mynt').count() == 0
    p.evaluate("id => { const r = D.rec.find(x => x.id === id); const f = Object.assign({}, r.f, {rem: euDay(0)}); delete f.k; return updateRecord(r, f, r.note, r.at); }", r['id']); p.evaluate("render()"); p.wait_for_timeout(300)
    assert p.locator('.mynt').count() == 1 and 'Sekretna notatka 123' in p.locator('.mynt').inner_text(); shot(p, 'mynotes-now')
    click(p, '.mynt [data-mymove]', t=500); assert p.locator('.mynt').count() == 0 and p.evaluate("id => D.rec.find(x => x.id === id).f.rem", r['id']) == p.evaluate("euDay(1)")
    p.evaluate("id => { const r = D.rec.find(x => x.id === id); const f = Object.assign({}, r.f, {rem: euDay(-1)}); delete f.k; return updateRecord(r, f, r.note, r.at); }", r['id']); p.evaluate("render()"); p.wait_for_timeout(300)
    assert p.locator('.mynt').count() == 1; click(p, '.mynt [data-mydone]', t=500)
    assert p.locator('.mynt').count() == 0 and p.evaluate("id => !!D.rec.find(x => x.id === id).f.done", r['id'])
    # journal: lock; record: banner, no comments
    p.evaluate("go({scr: 'logs'})"); p.wait_for_timeout(300); assert p.locator('.mylk').count() >= 1; shot(p, 'mynotes-log')
    p.locator('.recbtn:has(.mylk)').first.click(); p.wait_for_timeout(400); shot(p, 'mynotes-rec')
    t = p.inner_text('#app'); assert 'nikt inny' in t and 'Komentarze' not in t and 'przypomnień' not in t and p.locator('#cin').count() == 0, t[:400]
    # printed documents leave it out, the app keeps it
    html = p.evaluate("id => anDoc({a: id, g: [], ph: false}).then(d => JSON.stringify(d))", a0)
    assert 'Sekretna' not in html and p.evaluate("D.rec.some(x => x.mine)")
    csv = p.evaluate("typeof expRows === 'function' ? JSON.stringify(expRows()) : ''"); assert 'Sekretna' not in csv
    # a shared note with a reminder: in records, the card only for me
    p.evaluate("id => go({scr: 'card', ani: id})", a0); p.wait_for_timeout(300); p.locator('[data-add=an]').first.click(); p.wait_for_timeout(200)
    p.locator('[data-kwcat=obs]').click(); p.wait_for_timeout(150); p.locator('.kwopen [data-kind=onote]').click(); p.wait_for_timeout(200)
    click(p, '[data-myopen=rem]', t=150); click(p, '[data-myrem="1"]', t=150); p.fill('textarea[data-in=note]', 'Wspólna z przypomnieniem'); click(p, '[data-save]', t=600)
    s = p.evaluate("__mock.db.records.find(x => x.note === 'Wspólna z przypomnieniem')"); assert s and s['f']['rem'] == p.evaluate("euDay(1)") and not s['f'].get('priv'), s
    # edit keeps it private (who sees it is fixed), delete removes it from my_notes
    p.evaluate("id => openEdit(D.rec.find(x => x.id === id))", r['id']); p.evaluate("render()"); p.wait_for_timeout(300)
    assert 'Tylko ja' in p.inner_text('#app') and p.locator('[data-myp]').count() == 0 and p.locator('.myopt[disabled]').count() == 1
    p.fill('textarea[data-in=note]', 'Sekretna notatka 456'); click(p, '[data-save]', t=600)
    assert p.evaluate("__mock.db.my_notes[0].note") == 'Sekretna notatka 456' and p.evaluate("__mock.db.my_notes[0].f.priv") == 1
    p.evaluate("id => dropRecord(id)", r['id']); p.wait_for_timeout(200)
    assert p.evaluate("__mock.db.my_notes.length") == 0 and not p.evaluate("D.rec.some(x => x.mine)")
    # «Notatka» in the «+» menu: no animal, private by default; a department note when switched to «Wszyscy»
    p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(200); click(p, '[data-fab]', t=250)
    assert p.locator('[data-menu=mynote]').count() == 1; shot(p, 'mynotes-menu'); click(p, '[data-menu=mynote]', t=250)
    t = p.inner_text('#app'); assert 'Notatka' in t and 'czego dotyczy' not in t.lower() and p.locator('[data-myp][aria-pressed=true]').count() == 1 and p.locator('[data-myopen=topic]').count() == 1, t[:300]
    shot(p, 'mynotes-free'); p.fill('textarea[data-in=note]', 'Kupić rękawiczki'); click(p, '[data-myopen=rem]', t=150); assert p.locator('.mypanel [data-fv=rep]').count() == 1; click(p, '[data-myrem="7"]', t=150); click(p, '[data-save]', t=600)
    m = p.evaluate("__mock.db.my_notes.find(x => x.note === 'Kupić rękawiczki')"); assert m and not m['f'].get('nt') and m['f']['mnote'] == 1 and m['f']['k'] == 'dept' and m['bird'] == '—', m
    assert p.evaluate("recTitle(D.rec.find(x => x.note === 'Kupić rękawiczki'))") == 'Notatka'
    click(p, '[data-fab]', t=250); click(p, '[data-menu=mynote]', t=250); click(p, '[data-myp="0"]', t=150)
    p.fill('textarea[data-in=note]', 'Zebranie działu w piątek'); click(p, '[data-save]', t=600)
    d = p.evaluate("__mock.db.records.find(x => x.note === 'Zebranie działu w piątek')"); assert d and d['f']['k'] == 'dept' and d['f']['mnote'] == 1 and not d['f'].get('priv'), d
    # a topic other than «Inne» makes it a department note (until the switch is touched)
    click(p, '[data-fab]', t=250); click(p, '[data-menu=mynote]', t=250); assert p.locator('[data-menu=free]').count() == 0
    click(p, '[data-myopen=topic]', t=150); assert 'czego dotyczy' in p.inner_text('#app').lower(); shot(p, 'mynotes-topic')
    click(p, '[data-fv=kind][data-i="3"]', t=250); assert p.locator('[data-myp][aria-pressed=false]').count() == 1 and p.locator('.mypanel').count() == 0 and 'Awaria' in p.locator('[data-myopen=topic]').inner_text()
    shot(p, 'mynotes-awaria')
    p.fill('textarea[data-in=note]', 'Cieknie kran w kuchni'); click(p, '[data-save]', t=600)
    w = p.evaluate("__mock.db.records.find(x => x.note === 'Cieknie kran w kuchni')"); assert w and w['f']['kind'] == 3 and not w['f'].get('priv'), w
    assert p.evaluate("recTitle(D.rec.find(x => x.note === 'Cieknie kran w kuchni'))").startswith('Awaria')
    click(p, '[data-fab]', t=250); click(p, '[data-menu=mynote]', t=250); click(p, '[data-myp="0"]', t=150); click(p, '[data-myp="1"]', t=150); click(p, '[data-myopen=topic]', t=150); click(p, '[data-fv=kind][data-i="2"]', t=250)
    assert p.locator('[data-myp][aria-pressed=true]').count() == 1, 'the switch the user touched stays'
    p.evaluate("st.add = null; render()")
    # participants: the author picks colleagues; they read it, get the reminder, cannot edit
    p.evaluate("(() => { const x = {id: 'colleague-1', login: 'anna', display_name: 'Anna', role: 'staff', active: true, departments: ['ptaszarnia'], created_at: new Date().toISOString()}; __mock.db.profiles.push(x); D.prof.set(x.id, x); })()")
    other = p.evaluate("staffList().find(x => x.id !== me)?.id"); assert other
    click(p, '[data-fab]', t=250); click(p, '[data-menu=mynote]', t=250); assert p.locator('[data-myopen=who]').count() == 1
    click(p, '[data-myopen=who]', t=200); shot(p, 'mynotes-who'); click(p, f'[data-mysw="{other}"]', t=200)
    t = p.inner_text('#app'); assert 'Wybrane osoby' in t and 'Widzą tylko: Ty, ' in t, t[:500]
    p.fill('textarea[data-in=note]', 'Wspólna prywatna'); click(p, '[data-save]', t=600)
    w = p.evaluate("__mock.db.my_notes.find(x => x.note === 'Wspólna prywatna')"); assert w and w['shared_with'] == [other] and 'sw' not in w['f'], w
    assert p.evaluate("recDetails(D.rec.find(x => x.note === 'Wspólna prywatna')).some(([a, b]) => a === 'Kto widzi' && b.startsWith('Ty, '))")
    click(p, '[data-fab]', t=250); click(p, '[data-menu=mynote]', t=250); click(p, '[data-myopen=who]', t=200); click(p, f'[data-mysw="{other}"]', t=150); click(p, '[data-myp="0"]', t=150)
    p.fill('textarea[data-in=note]', 'Jednak dla wszystkich'); click(p, '[data-save]', t=600)
    j = p.evaluate("__mock.db.records.find(x => x.note === 'Jednak dla wszystkich')"); assert j and 'sw' not in j['f'], j
    # a colleague's private note shared with me: visible with a lock, in «Teraz», not editable; «Gotowe» works through the RPC
    p.evaluate("__mock.db.my_notes.push({id: 'zz2', created_by: 'other-user', shared_with: [me], type: 'obs', bird: '—', event_at: new Date().toISOString(), f: {k: 'dept', priv: 1, rem: '2000-01-01'}, note: 'Dla mnie od kolegi', created_at: new Date().toISOString()})")
    p.evaluate("LOAD.my_notes().then(render)"); p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
    r2 = p.evaluate("D.rec.find(x => x.id === 'zz2')"); assert r2 and r2['mine'] and not p.evaluate("canEditRec(D.rec.find(x => x.id === 'zz2'))")
    assert p.locator('.mynt').count() == 1 and 'Dla mnie od kolegi' in p.locator('.mynt').inner_text() and 'Notatka od' in p.locator('.mynt').inner_text(); shot(p, 'mynotes-shared-now')
    click(p, '.mynt [data-mydone]', t=500); assert p.locator('.mynt').count() == 0 and p.evaluate("!!__mock.db.my_notes.find(x => x.id === 'zz2').f.done")
    # someone else's private note never reaches me — admin included
    assert p.evaluate("D.prof.get(me).role") == 'admin'
    p.evaluate("__mock.db.my_notes.push({id: 'zz1', created_by: 'other-user', type: 'obs', bird: '—', event_at: new Date().toISOString(), f: {k: 'dept', priv: 1, rem: '2000-01-01'}, note: 'Cudza notatka', created_at: new Date().toISOString()})")
    p.evaluate("LOAD.my_notes().then(render)"); p.evaluate("go({scr: 'now'})"); p.wait_for_timeout(300)
    assert not p.evaluate("D.rec.some(x => x.note === 'Cudza notatka')") and 'Cudza' not in p.inner_text('#app')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK my notes')
