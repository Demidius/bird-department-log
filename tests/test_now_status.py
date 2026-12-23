# The Now counters open unique animal cards and the corresponding journal entries.
from pathlib import Path

exec((Path(__file__).resolve().parent / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    for width in (390, 1400):
        p = page(browser, w=width)
        ids = p.evaluate("""() => {
            const [a, b, c, child, d] = D.an, at = Date.now() - 60000;
            const row = (id, animal, k, f = {}) => ({id, department: animal.department, k, type: k, sp: animal.species_id, bird: animal.name, at, by: me, note: '', f});
            D.rec = [row('rx1', a, 'tstart', {drug: 'Test A'}), row('rx2', a, 'tstart', {drug: 'Test B'}),
                row('rx3', b, 'tstart', {drug: 'Test C'}), row('unrelated-health', c, 'injury'),
                row('watch1', c, 'watch'), row('incub1', d, 'incub'),
                row('young1', b, 'hatch', {n: 2, kids: [child.name]}), row('young2', a, 'birth', {n: 1})];
            render();
            return [a.id, b.id, c.id, d.id, child.id];
        }""")
        p.locator('[data-now-status=treatment]').click()
        assert p.locator('.stack .bl-who[data-ani]').count() == 2
        p.locator(f'.stack [data-ani="{ids[0]}"]').click()
        p.wait_for_function("st.scr === 'card'")
        p.evaluate('history.back()')
        p.wait_for_function("st.scr === 'status' && st.nowStatusTab === 'animals'")
        p.locator('[data-now-status-tab=records]').click()
        assert p.locator('.stack [data-rec]').count() == 3
        assert p.locator('.stack [data-rec=unrelated-health]').count() == 0
        assert p.locator('[data-now-status]').count() == 4
        assert p.locator('[data-now-status=treatment]').get_attribute('aria-pressed') == 'true'
        p.locator('[data-now-status=incubation]').click()
        assert p.locator('[data-now-status=incubation]').get_attribute('aria-pressed') == 'true'
        assert p.locator('[data-now-status-tab=records]').get_attribute('aria-pressed') == 'true'
        assert p.locator('.stack [data-rec=incub1]').count() == 1
        p.locator('[data-now-status=treatment]').click()
        p.locator('.stack [data-rec=rx1]').click()
        p.wait_for_function("st.scr === 'rcard'")
        p.evaluate('history.back()')
        p.wait_for_function("st.scr === 'status' && st.nowStatusTab === 'records'")
        p.evaluate('history.back()')
        p.wait_for_function("st.scr === 'now'")

        for status, count in [('watch', 1), ('incubation', 1), ('young', 1)]:
            counter = p.locator(f'[data-now-status={status}]')
            assert counter.locator('b').inner_text() == str(count)
            counter.click()
            if status == 'young':
                assert p.locator(f'.stack [data-ani="{ids[4]}"]').count() == 1
                assert p.locator('.stack .bl-who[data-ani]').count() == 1
                p.evaluate("D.rec.push({...D.rec.find(r=>r.id==='young1'), id:'repeat'}); render()")
                assert counter.locator('b').inner_text() == '1'
                p.evaluate("D.rec.pop(); anByName(D.rec.find(r=>r.id==='young1').f.kids[0]).status='out'; render()")
                assert counter.locator('b').inner_text() == '0'
                assert p.locator('.stack .bl-who[data-ani]').count() == 0
            p.locator('[data-now-status-tab=records]').click()
            assert p.locator('.stack [data-rec]').count() == (2 if status == 'young' else 1)
            p.evaluate('history.back()')
            p.wait_for_function("st.scr === 'now'")
        # Severity comes from the newest explicit assessment, even without a prescription.
        patient_ids = p.evaluate("""() => {
            const [a, b, c, archived, recovered, mild, place, hidden] = D.an;
            const time = Date.now() - 60000;
            archived.status = 'out'; hidden.department = 'cites'; b.grp = {m:1};
            const row = (id, animal, k, f, delta=0) => ({id, bird:animal.name, department:animal.department,
                sp:animal.species_id, k, type:k, at:time+delta, created:time+delta, note:'', by:me, f});
            D.rec = [row('A-med',a,'tstart',{drug:'A'}),row('A-med2',a,'tstart',{drug:'B'}),
                row('A-injury',a,'injury',{sev:'1'}),row('B-injury',b,'injury',{sev:2}),
                row('C-med',c,'tstart',{drug:'C'}),row('B-older',b,'injury',{sev:0},-10),
                row('B-ungraded',b,'injury',{},5),row('B-place',b,'injury',{sev:0,place:b.name},7),
                row('out-injury',archived,'injury',{sev:2}),row('recovered-injury',recovered,'injury',{sev:2}),
                row('recovery',recovered,'tend',{why:1},2),row('mild',mild,'injury',{sev:0}),
                row('place',place,'injury',{sev:2,place:place.name}),row('hidden',hidden,'injury',{sev:2})];
            render(); return [a.id,b.id,c.id];
        }""")
        counter = p.locator('[data-now-status=treatment]')
        assert counter.locator('b').inner_text() == '3'
        counter.click()
        patient = lambda i: p.locator(f'.stack [data-ani="{patient_ids[i]}"]')
        assert patient(0).locator('.injury-level').inner_text() == p.evaluate("kName('injury') + ' · ' + pick('sev', 1)")
        assert patient(1).locator('.injury-level').inner_text() == p.evaluate("kName('injury') + ' · ' + pick('sev', 2)")
        assert patient(2).locator('.injury-level').count() == 0
        assert p.locator('.stack [data-ani]').count() == 3
        p.locator('[data-now-status-tab=records]').click()
        assert p.locator('[data-rec=B-injury]').count() == 1
        assert p.locator('.stack [data-rec=B-place],.stack [data-rec=hidden]').count() == 0
        # Editing the existing assessment refreshes the list. A medication-only patient remains.
        p.evaluate("D.rec.find(r=>r.id==='B-injury').f.sev=0; D.rec.find(r=>r.id==='A-injury').f.sev=0; render()")
        assert counter.locator('b').inner_text() == '2'
        p.locator('[data-now-status-tab=animals]').click()
        assert patient(1).count() == 0 and patient(0).locator('.injury-level').count() == 0
        p.close()
    browser.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
