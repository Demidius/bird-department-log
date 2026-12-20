# reports.js: «More» → «E-mail reports» (admin only): new report (address, department, what to include, how often, hour, language),
# validation, saved row, list line, edit to weekly, test send (mock answers like the Edge Function), delete; staff sees no row.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    p.evaluate("go({scr: 'more'})"); p.wait_for_timeout(200)
    assert p.locator('[data-scr=reports]').count() == 1
    click(p, '[data-scr=reports]', t=300); assert p.evaluate("st.scr") == 'reports'
    assert p.locator('.bl-nav [data-scr=more][aria-current=page]').count() == 1
    click(p, '[data-rpnew]', t=300); assert p.locator('.rpsh').count() == 1
    shot(p, 'rp_new')
    assert p.locator('[data-rpinventory]').get_attribute('aria-pressed') == 'false'
    click(p, '[data-rpinventory]', t=150)
    click(p, '[data-rpsave]', t=300); assert 'e-mail' in p.locator('.rpsh .err').inner_text()
    p.fill('#rpemail', 'Kierownik@Example.com')
    click(p, '[data-rpall]', t=150); click(p, '[data-rpdev]', t=150); click(p, '[data-rpinventory]', t=150)
    click(p, '[data-rpsave]', t=300); assert 'raporcie' in p.locator('.rpsh .err').inner_text()
    click(p, '[data-rpinventory]', t=150)
    click(p, '[data-rpkind=health]', t=150); click(p, '[data-rpkind=move]', t=150); click(p, '[data-rpkind=obs]', t=150)
    p.select_option('#rphour', '6'); click(p, '[data-rplang=ru]', t=150)
    shot(p, 'rp_form')
    click(p, '[data-rpsave]', t=500)
    r = p.evaluate("__mock.db.report_subs[0]")
    assert r["include_inventory"] is True
    assert (r['email'], r['departments'], r['kinds'], r['freq'], r['hour'], r['lang'], r['active']) == ('kierownik@example.com', ['ptaszarnia'], ['health', 'move', 'obs'], 'day', 6, 'ru', True), r
    assert p.locator('.rpsh').count() == 0 and p.locator('.rprow').count() == 1
    row = p.locator('.rprow').inner_text(); assert 'kierownik@example.com' in row and '06:00' in row and 'Codziennie' in row, row
    shot(p, 'rp_list')
    # edit → weekly on Friday, test send, back closes the sheet
    click(p, '.rprow', t=300); click(p, '[data-rpfreq=week]', t=150); click(p, '[data-rpwd="4"]', t=150)
    assert p.locator('[data-rpinventory]').get_attribute('aria-pressed') == 'true'
    assert 'czas warszawski' in p.locator('.rpsh').inner_text()
    sb = p.evaluate("(() => { const b = document.querySelector('[data-rpsave]').getBoundingClientRect(); return b.bottom <= innerHeight && b.top >= 0; })()")
    assert sb, 'save button must be visible on the phone'
    ov = p.evaluate("(() => { const r = q => document.querySelector(q).getBoundingClientRect(), s = r('[data-rpsave]'), t = r('[data-rptest]'); return t.bottom <= s.top + 1 && t.top >= 0; })()")
    assert ov, 'test / delete buttons must sit above «Zapisz», not under it'
    click(p, '[data-rptest]', t=300); assert 'Najpierw zapisz' in p.locator('.rpsh .err').inner_text()
    click(p, '[data-rpsave]', t=500)
    r = p.evaluate("__mock.db.report_subs[0]"); assert (r['freq'], r['weekday'], r['month_day']) == ('week', 4, None), r
    assert r["include_inventory"] is True
    click(p, '.rprow', t=300)
    click(p, '[data-rptest]', t=400); assert 'próbny' in p.locator('#toast').inner_text(), p.locator('#toast').inner_text()
    assert p.evaluate("__mock.calls.some(c => c.name === 'report' && c.body.action === 'test')")
    p.go_back(); p.wait_for_timeout(300); assert p.locator('.rpsh').count() == 0 and p.evaluate("st.scr") == 'reports'
    # monthly day out of range, then delete
    click(p, '.rprow', t=300); click(p, '[data-rpfreq=month]', t=150); p.fill('#rpmd', '31'); click(p, '[data-rpsave]', t=300)
    assert '1–28' in p.locator('.rpsh .err').inner_text()
    click(p, '[data-rpdel]', t=300); click(p, 'button[data-cf=yes]', t=500)
    assert p.evaluate("__mock.db.report_subs.length") == 0 and p.locator('.rprow').count() == 0
    # a staff account: no row in «More», the screen falls back to «More»
    q = page(b, 390, 844, pre="__mock.db.profiles.push({id: __mock.users[0].id, login: 'tester', display_name: 'Tester', role: 'staff', departments: ['ptaszarnia'], active: true, created_at: new Date().toISOString()})")
    q.evaluate("go({scr: 'more'})"); q.wait_for_timeout(200)
    assert q.locator('[data-scr=reports]').count() == 0
    q.evaluate("go({scr: 'reports'})"); q.wait_for_timeout(200); assert q.locator('[data-rpnew]').count() == 0
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('reports passed: admin screen, form, validation, saved row, weekly edit, test send, back, delete; staff has no access.')

