# «Zgłoszenia»: the author edits / deletes own comment; an administrator deletes another's; photos stand apart from the text.
from pathlib import Path
exec(Path(__file__).with_name('test_feedback.py').read_text().split('\nwith sync_playwright() as pw:')[0])

def yes(p):
    click(p, '[data-cf=yes]'); p.wait_for_timeout(400)

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(b, w=360)
    p.set_default_timeout(4000)
    p.evaluate('window.__PROTO={}')
    click(p,'[data-scr=more]'); click(p,'[data-scr=feedback]')
    click(p,'[data-fb-add]'); click(p,'[data-fb-kind=idea]')
    p.fill('#fb-text-task','Zgłoszenie'); click(p,'.fb-create .solid')
    click(p,'[data-thread]')
    p.fill('.fb-reply textarea','Pierwsza wersja')
    img = dict(name='screen.png',mimeType='image/png',buffer=p.screenshot())
    p.set_input_files('.fb-reply input[type=file]',img); p.wait_for_selector('.fb-reply [data-unpick]')
    click(p,'.fb-reply .solid'); p.wait_for_selector('.fb-thread [data-zoom-fb]')
    gap = p.evaluate("(() => { const t = document.querySelector('.fb-thread .ct').getBoundingClientRect(), g = document.querySelector('.fb-thread .fb-gal').getBoundingClientRect(); return g.top - t.bottom; })()")
    assert gap >= 8, ('gap between comment text and photos', gap)
    # edit
    click(p,'[data-fb-cedit]')
    assert p.evaluate("document.activeElement.id").startswith('fb-edit-')
    p.fill('.fb-cedit textarea','Poprawiona wersja')
    click(p,'.fb-cedit .solid'); p.wait_for_timeout(400)
    c = p.evaluate('__mock.db.feedback_comments[0]')
    assert c['body']=='Poprawiona wersja' and c['edited_at'] and c['pictures'], c
    assert 'Poprawiona wersja' in p.inner_text('.fb-thread') and 'edytowano' in p.inner_text('.fb-thread')
    # cancel keeps the text
    click(p,'[data-fb-cedit]'); p.fill('.fb-cedit textarea','xxx'); click(p,'[data-fb-cedit-cancel]')
    assert p.evaluate('__mock.db.feedback_comments[0].body')=='Poprawiona wersja'
    shot(p,'fbedit')
    assert not overflow(p), overflow(p)
    # someone else's comment: staff sees no buttons, an administrator only «Usuń»
    p.evaluate("__mock.db.feedback_comments.push({id:'00000000-0000-4000-8000-0000000000c2',task_id:__mock.db.feedback_tasks[0].id,created_by:'00000000-0000-4000-8000-0000000000ff',created_at:new Date().toISOString(),body:'Od kogoś',pictures:[],picture_count:0})")
    click(p,'[data-fb-refresh]'); p.wait_for_timeout(500)
    if not p.locator('.fb-panel').count(): click(p,'[data-thread]')
    other = p.locator('.cmt', has_text='Od kogoś')
    assert other.locator('[data-fb-cedit]').count()==0 and other.locator('[data-fb-cdel]').count()==1
    p.evaluate("myProfile.role='staff';render()")
    assert p.locator('.cmt', has_text='Od kogoś').locator('[data-fb-cdel]').count()==0
    p.evaluate("myProfile.role='admin';render()")
    p.locator('.cmt', has_text='Od kogoś').locator('[data-fb-cdel]').click(); yes(p)
    assert p.evaluate('__mock.db.feedback_comments.length')==1
    # own delete
    click(p,'[data-fb-cdel]'); yes(p)
    assert p.evaluate('__mock.db.feedback_comments.length')==0
    assert not p.locator('.fb-thread').count()
    assert not errors, errors
    b.close()
    print('OK feedback comment edit')
