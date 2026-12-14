# calicons.js: calendar marks — records (clipboard), expected by themselves (hourglass), to do (check box);
# day list shows to-do rows as «Do zrobienia: …» with their own frame.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b, 390, 844)
    # a regular procedure today (to do) and an incubation due today (expected by itself)
    p.evaluate("""(() => {
      const a = D.an.find(x => !x.grp && x.status !== 'out'), t = Date.now();
      D.rec.push({id: 'pl1', k: 'plan', type: 'obs', bird: a.name, sp: a.species_id, at: t - 3600e3, by: me, note: '', f: {k: 'plan', pk: 0, pm: 0, d: ymd(t), name: 'Trening'}});
      D.rec.push({id: 'in1', k: 'incub', type: 'incub', bird: a.name, sp: a.species_id, at: t - 10 * DAY, by: me, note: '', f: {k: 'incub', days: 10}});
      go({scr: 'cal'}); })()"""); p.wait_for_timeout(300)
    kinds = p.evaluate("(() => { const l = calEvents().get(dayKey(Date.now())) || []; return l.filter(e => e.exp).map(e => [e.r.k, !!e.todo]); })()")
    assert ['incub', False] in kinds, kinds
    todo = [k for k in kinds if k[1]]; assert ['plan', True] in kinds, kinds
    cell = p.locator('.cd.today .cal-counts')
    if todo: assert cell.locator('.cal-count.todo').count() == 1, cell.inner_html()
    assert cell.locator('.cal-count.expected').count() == 1
    assert 'M7 3h10' in cell.locator('.cal-count.expected').inner_html()  # hourglass
    h = p.evaluate("calDayCounts([{r: {k: 'obs'}}, {exp: 1, todo: 1, r: {k: 'plan'}}, {exp: 1, r: {k: 'incub'}}, {exp: 1, todo: 1, r: {k: 'dept'}}])")
    assert 'recorded' in h and '>1</span>' in h and 'todo' in h and '>2</span>' in h, h
    rows = p.locator('.guessrow')
    texts = rows.all_inner_texts()
    if todo: assert any(t.startswith('Do zrobienia') for t in texts) and p.locator('.guessrow.todorow').count() >= 1, texts
    assert any(t.startswith('Spodziewane') for t in texts), texts
    shot(p, 'calicons')
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('calicons passed: hourglass for expected, check box for to do, list labels.')
