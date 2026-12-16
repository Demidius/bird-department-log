from pathlib import Path
exec(Path(__file__).with_name('test_newui.py').read_text().split('with sync_playwright() as pw:')[0])
html = re.sub(r"<script>if .*?serviceWorker.*?</script>", "", html)

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(b,320)
    p.set_default_timeout(5000)
    p.evaluate("""() => {
      const t={id:crypto.randomUUID(), created_by:crypto.randomUUID(), created_at:new Date().toISOString(),kind:'idea',status:'working',body:'Test'};
      __mock.db.feedback_tasks.push(t);
      __mock.db.feedback_comments.push({...t,id:crypto.randomUUID(),task_id:t.id,body:'Komentarz'});
    }""")
    click(p,'[data-scr=more]')
    click(p,'[data-scr=feedback]')
    p.wait_for_selector('.fb-actions summary')
    for w in (320,390,1440):
        p.set_viewport_size({'width':w,'height':844})
        click(p,'.fb-actions summary')
        assert not overflow(p), overflow(p)
        assert p.locator('[data-fb-add]').bounding_box()['y']==p.locator('[data-watch=all]').bounding_box()['y']
        shot(p,'feedback-actions-'+str(w))
        p.keyboard.press('Escape')
    click(p,'.fb-actions summary')
    click(p,'[data-fb-move]')
    p.wait_for_function('__mock.db.feedback_tasks[0].archived')
    assert not p.locator('[data-thread]').count()
    click(p,'[data-fb-archive]')
    click(p,'[data-thread]')
    assert 'Komentarz' in p.inner_text('.fb-thread') and not p.locator('.fb-reply').count()
    click(p,'.fb-actions summary')
    click(p,'[data-fb-move]')
    click(p,'[data-fb-archive]')
    click(p,'[data-thread]')
    assert p.input_value('[data-fb-status]')=='working' and 'Komentarz' in p.inner_text('.fb-thread')
    p.evaluate("myProfile.role='staff';render()")
    assert not p.locator('.fb-actions,[data-fb-archive],[data-fb-delete],[data-watch=all]').count()
    p.evaluate("myProfile.role='admin';render()")
    for choice in ('no','yes'):
        click(p,'.fb-actions summary')
        click(p,'[data-fb-delete]')
        click(p,'button[data-cf='+choice+']')
    assert p.evaluate('!__mock.db.feedback_tasks.length && !__mock.db.feedback_comments.length')
    assert not errors, errors
    print('OK archive')
