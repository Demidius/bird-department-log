# rxstart.js / model.js rxStart: «Pierwsze podanie» in «Nowe zlecenie» — a later date waits: not in «Now», «Zaplanowane» in the card,
# calendar on its first (and last) day, reminders from that day; on that day it becomes an ordinary active prescription.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        aid = p.evaluate("D.an.find(a => a.status !== 'out' && !a.grp && !activeTreatments().some(x => key(x.r.bird) === key(a.name))).id")
        n0 = p.evaluate("activeTreatments().length")
        p.evaluate("id => go({scr: 'card', ani: id})", aid); p.wait_for_timeout(200)
        click(p, '[data-add=an]'); click(p, '[data-kind=tstart]')
        if p.locator('[data-rxmore]').count(): click(p, '[data-rxmore]')  # «Pierwsze podanie» is behind «Więcej opcji» (entry.js)
        assert p.locator('[data-rxfrom="0"][aria-pressed=true]').count() == 1  # today by default
        click(p, '[data-rxfrom="1"]'); assert p.locator('[data-rxfrom="1"][aria-pressed=true]').count() == 1
        day = p.evaluate("rxDay(13)")
        p.locator('[data-rxdate]').fill(day); p.locator('[data-rxdate]').dispatch_event('change'); p.wait_for_timeout(200)
        assert p.evaluate("F().fv.from") == day and p.locator('[data-rxfrom][aria-pressed=true]').count() == 0
        assert 'Teraz' in p.locator('.rxfrom + .tip, .bl-field .tip').first.inner_text()
        p.fill('#medin', 'Iwermektyna'); click(p, '[data-fv=days][data-n="3"]')
        # «jednorazowo» hides «Ile dni» (and the field is «Dzień podania»); another frequency shows it again
        click(p, '[data-fv=freq][data-i="4"]'); assert p.locator('[data-fv=days]').count() == 0 and p.locator('.bl-field > span', has_text='Dzień podania').count() == 1
        click(p, '[data-fv=freq][data-i="0"]'); assert p.locator('[data-fv=days]').count() >= 4 and p.locator('.bl-field > span', has_text='Pierwsze podanie').count() == 1
        assert p.locator('[data-fv=days][data-n="3"][aria-pressed=true]').count() == 1
        shot(p, f'rxstart-form-{w}')
        click(p, '[data-save]', t=600)
        p.wait_for_function("D.rec.some(r => r.f.drug === 'Iwermektyna')")
        r = p.evaluate("(() => { const r = D.rec.find(r => r.f.drug === 'Iwermektyna'); return {from: r.f.from, id: r.id}; })()")
        assert r['from'] == day, r
        assert p.evaluate("D.rec.find(r => r.f.drug === 'Iwermektyna').f.days") == 3
        # not active, not in «Now»; planned in the card
        assert p.evaluate("activeTreatments().length") == n0
        assert not p.evaluate("id => taskCards().some(x => x.rx && x.rx.id === id)", r['id'])
        p.evaluate("id => go({scr: 'card', ani: id})", aid); p.wait_for_timeout(250)
        assert p.locator('.rxplan').count() == 1 and 'Iwermektyna' in p.locator('.rxplan').inner_text()
        assert p.locator('.cardscr .sec', has_text='Zaplanowane').count() == 1
        p.locator('.rxplan').scroll_into_view_if_needed(); shot(p, f'rxstart-card-{w}')
        # calendar: first dose on that day, end 2 days later (3 days)
        ev = p.evaluate("d => { const E = calEvents(), k = dayKey(rxStart({f: {from: d}})), k2 = dayKey(rxStart({f: {from: d}}) + 2 * DAY + DAY / 2); return [(E.get(k) || []).map(e => e.label || ''), (E.get(k2) || []).map(e => e.label || '')]; }", day)
        assert any('Pierwsze podanie' in x for x in ev[0]) and any('Koniec leczenia' in x for x in ev[1]), ev
        # the journal title says from when
        assert 'od ' in p.evaluate("id => recTitle(D.rec.find(r => r.id === id))", r['id'])
        # reminders: live, the next one on that day
        assert p.evaluate("id => ntfLive(id)", r['id'])
        # the day comes: an ordinary prescription, due today
        p.evaluate("id => { D.rec.find(r => r.id === id).f.from = rxDay(0); render(); }", r['id'])
        assert p.evaluate("id => activeTreatments().some(x => x.r.id === id && x.due)", r['id'])
        assert p.evaluate("id => taskCards().some(x => x.rx && x.rx.id === id)", r['id'])
        p.evaluate("id => go({scr: 'card', ani: id})", aid); p.wait_for_timeout(200); assert p.locator('.rxplan').count() == 0
        # «Dziś» = no f.from
        click(p, '[data-add=an]'); click(p, '[data-kind=tstart]'); p.fill('#medin', 'Teraz-lek')
        click(p, '[data-fv=days][data-n="7"]'); click(p, '[data-fv=freq][data-i="4"]')  # days picked, then «jednorazowo»: not saved
        shot(p, f'rxstart-once-{w}'); click(p, '[data-save]', t=600)
        p.wait_for_function("D.rec.some(r => r.f.drug === 'Teraz-lek')")
        assert p.evaluate("D.rec.find(r => r.f.drug === 'Teraz-lek').f.from") is None
        assert p.evaluate("D.rec.find(r => r.f.drug === 'Teraz-lek').f.days") is None
        assert not overflow(p), overflow(p)
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('rxstart passed: today default, tomorrow / date, saved f.from, not in Now, «Zaplanowane» in card, calendar first / last day, title, reminders live, active on the day.')
