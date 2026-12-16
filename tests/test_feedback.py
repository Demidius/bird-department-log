# feedback.js «Zgłoszenia»: create (kind chips + text), status chips with counts, sort, threads, admin status chips, author delete,
# viewer read-only, «nowe» since the last visit and the counter on the «Więcej» row, RU / dark / PC.
from pathlib import Path
exec(Path(__file__).with_name('test_newui.py').read_text().split('with sync_playwright() as pw:')[0])

# The test origin serves only mocked assets.
html = re.sub(r'<script>if .*?serviceWorker.*?</script>', '', html)
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(b)
    p.set_default_timeout(3000)
    click(p, '[data-scr=more]')
    click(p, '[data-scr=qrlist] + [data-scr=feedback]')
    assert 'Brak zgłoszeń' in p.inner_text('.fb')
    # no kind chosen — refused with a message, the text stays
    click(p, '[data-fb-add]'); p.fill('#fb-text-task', 'bez typu'); click(p, '.fb-create button.solid')
    assert 'typ' in p.inner_text('#toast').lower() and p.input_value('#fb-text-task') == 'bez typu'
    click(p, '.fb-create [data-fb-add]')  # Anuluj
    for kind in ['idea','bug','question']:
        click(p, '[data-fb-add]')
        click(p, f'[data-fb-kind={kind}]')
        assert p.locator(f'[data-fb-kind={kind}][aria-pressed=true]').count() == 1
        p.fill('#fb-text-task', kind + ' <img src=x>')
        click(p, '.fb-create button.solid')
        p.wait_for_function("k => document.querySelector('.fb-body') && document.querySelector('.fb-body').innerText.startsWith(k)", arg=kind)
    assert not p.locator('.fb img').count()
    assert p.locator('[data-fb-filter=""] .cn').inner_text() == '3' and p.locator('[data-fb-filter=new] .cn').inner_text() == '3'
    click(p, '[data-fb-sort=asc]')
    assert p.locator('.fb-body').first.inner_text().startswith('idea')
    click(p, '[data-thread]')
    assert p.locator('.fb-ctl [data-watch]').count() == 1 and not p.inner_text('.fb-ctl [data-watch]').strip()
    p.select_option('select[data-fb-status]', 'done'); p.wait_for_function("__mock.db.feedback_tasks.some(t => t.status === 'done')")
    p.wait_for_timeout(300); assert p.eval_on_selector('select[data-fb-status]', 'e => e.value') == 'done'
    click(p, '[data-fb-sort=status]')
    assert p.locator('.fb-body').last.inner_text().startswith('idea')
    click(p, '[data-fb-filter=done]')
    assert p.locator('[data-thread]').count() == 1 and p.locator('[data-fb-filter=done][aria-pressed=true] .cn').inner_text() == '1'
    p.fill('.fb-panel textarea', 'Komentarz')
    p.evaluate('render()')
    click(p, '.fb-panel form button.solid')
    p.wait_for_function("document.querySelector('.fb-thread .ct') && document.querySelector('.fb-thread .ct').innerText === 'Komentarz'")
    assert p.locator('.fb-cnt').first.inner_text().strip() == '1'
    shot(p, 'feedback')
    assert not overflow(p)
    p.evaluate("myProfile.role='staff';render()")
    assert not p.locator('[data-fb-status]').count()
    click(p, '[data-fb-delete]')
    click(p, '[data-cf=yes]')
    p.wait_for_function("!__mock.db.feedback_comments.length")
    click(p, '[data-fb-filter=""]')
    assert p.locator('[data-thread]').count() == 2
    click(p, '[data-fb-filter=rejected]'); assert 'z tym statusem' in p.inner_text('.fb'); click(p, '[data-fb-filter=""]')
    p.evaluate("myProfile.role='viewer';render()")
    click(p, '[data-thread]')
    assert not p.locator('[data-fb-add],.fb textarea,[data-fb-delete],[data-fb-status]').count()
    p.evaluate("myProfile.role='admin';render()")
    # another account writes: «nowe» on the card and the counter on «Więcej»
    p.evaluate("""() => { const o = crypto.randomUUID(); __mock.db.profiles.push({id: o, login: 'anna', display_name: 'Anna', role: 'staff', active: true, departments: ['ptaszarnia'], created_at: new Date().toISOString()});
      const t = __mock.db.feedback_tasks[0], later = new Date(Date.now() - 1000).toISOString();
      __mock.db.feedback_tasks.push({id: crypto.randomUUID(), created_by: o, created_at: later, kind: 'bug', status: 'new', body: 'Od Anny'});
      __mock.db.feedback_comments.push({id: crypto.randomUUID(), task_id: t.id, created_by: o, created_at: later, body: 'Odpowiedź Anny'});
      FB_UNSEEN.at = 0; return LOAD.profiles(); }""")
    click(p, '[data-scr=more]'); p.wait_for_selector('.fb-unseen')
    assert p.inner_text('.fb-unseen').startswith('2'), p.inner_text('.fb-unseen')
    click(p, '[data-scr=feedback]'); p.wait_for_selector('.fb-card .nw')
    assert 'Od Anny' in p.inner_text('.fb-card:has(.nw)') and p.locator('.fb-cnt.hasnew').count() == 1
    shot(p, 'feedback_new')
    p.evaluate('FB_UNSEEN.at = 0'); click(p, '[data-scr=more]'); p.wait_for_timeout(400); assert not p.locator('.fb-unseen').count()  # seen now
    click(p, '[data-lang=ru]')
    click(p, '[data-thm=dark]')
    click(p, '[data-scr=feedback]')
    click(p, '[data-fb-add]'); click(p, '[data-fb-kind=idea]')
    shot(p, 'feedback_dark')
    assert not overflow(p)
    p.set_viewport_size({'width':1280,'height':800})
    p.wait_for_timeout(300)
    assert p.is_visible('[data-thread]')
    assert p.is_visible('[data-fb-add]')
    shot(p, 'feedback_pc')
    p.go_back()
    p.wait_for_timeout(300)
    assert p.evaluate('st.scr') == 'more'
    assert not errors, errors
    print('OK feedback')
