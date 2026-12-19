# Quick search finds by tags / ZIMS and filters by tag chips in «Które zwierzę?»; ⤢ opens the advanced search: text anywhere in the
# card and its records with the place of the match, filters, sorting; from the picker the ticks go back; from the list a row opens the card.
import pathlib
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])
with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for w in (390, 1280):
        p = page(b, w, 900)
        ids = p.evaluate("""(async () => {
          const an = D.an.filter(a => a.status === 'active' && !a.grp).slice(0, 3), me0 = me, d = 864e5, now = Date.now();
          __mock.db.card_tags.push({id: 'tg-1', department: an[0].department, name: 'Dowód rzeczowy', color: 1, sort: 1, created_by: me0, created_at: new Date().toISOString()});
          const c = id => __mock.db.collection.find(x => x.id === id);
          c(an[0].id).tags = ['tg-1']; c(an[0].id).zims = 'RSC777';
          c(an[1].id).note = 'Znaleziony pod mostem Poniatowskiego';
          const push = (a, type, f, at, note) => __mock.db.records.push({id: crypto.randomUUID(), department: a.department, type, species_id: a.species_id, bird: a.name, event_at: new Date(at).toISOString(), f, note: note || '', created_by: me0, created_at: new Date(at).toISOString()});
          push(an[2], 'obs', {k: 'obs'}, now - 3 * d, 'Kuleje na lewą nogę po upadku');
          push(an[2], 'tstart', {drug: 'Meloksykam', dose: '0,1 ml', route: 0, days: 20}, now - 9 * d);
          push(an[1], 'obs', {k: 'score', scales: ['general'], ratings: [3]}, now - 1 * d);
          await Promise.all([LOAD.card_tags(), LOAD.collection(), LOAD.records()]);
          return an.map(a => a.id); })()""")
        # quick search: by tag name and by ZIMS
        p.evaluate("go({scr: 'animals'})"); p.wait_for_timeout(300)
        p.fill('#lq', 'dowód'); p.wait_for_timeout(400)
        assert p.locator(f'[data-ani="{ids[0]}"]').count() == 1 and p.locator('.scroll [data-ani]').count() == 1, p.locator('.scroll [data-ani]').count()
        p.fill('#lq', 'rsc777'); p.wait_for_timeout(400); assert p.locator(f'[data-ani="{ids[0]}"]').count() >= 1
        p.fill('#lq', ''); p.wait_for_timeout(300)
        # picker: tag chips
        p.evaluate("newAdd({step: 'menu'}); render()"); click(p, '[data-menu=animal]')
        assert p.locator('.plist ~ * [data-wtagf], [data-wtagf]').count() == 1
        click(p, '[data-wtagf]'); assert p.locator('.plist [data-ani]').count() == 1
        click(p, '[data-wtagf]'); assert p.locator('.plist [data-ani]').count() > 3
        # advanced search from the picker: a word from the note, ticks come back
        click(p, '[data-asopen=pick]'); assert p.locator('.asscr').count() == 1
        p.fill('#asq', 'poniatowskiego'); p.wait_for_timeout(450)
        assert p.locator('.asres [data-ani]').count() == 1 and 'Notatka' in p.inner_text('.ashit') and p.locator('.ashit mark').count() == 1
        # a record's text and drug
        p.fill('#asq', 'lewą nogę'); p.wait_for_timeout(450); assert p.locator(f'.asres [data-ani="{ids[2]}"]').count() == 1, p.inner_text('.asres')[:300]
        p.fill('#asq', 'meloksykam'); p.wait_for_timeout(450); assert p.locator(f'.asres [data-ani="{ids[2]}"]').count() == 1
        click(p, f'.asres [data-ck="{ids[2]}"]'); assert 'Wybrano: 1' in p.inner_text('.asfoot')
        shot(p, f'asearch-pick-{w}'); assert not overflow(p), overflow(p)
        click(p, '.asfoot [data-asclose]'); assert p.locator('.asscr').count() == 0 and p.evaluate(f"st.multi.has('{ids[2]}') && F().step === 'who'")
        p.evaluate("st.add = null; st.multi = new Set(); render()")
        # from the list: filters and sorting
        p.evaluate("go({scr: 'animals'})"); p.wait_for_timeout(300)
        click(p, '[data-asopen=list]'); click(p, '[data-asfold]')
        click(p, '[data-asf=rx]'); n_rx = p.locator('.asres [data-ani]').count(); assert p.locator(f'.asres [data-ani="{ids[2]}"]').count() == 1 and n_rx == p.evaluate('activeTreatments().map(x => x.r.bird).filter((v, i, s) => s.indexOf(v) === i).length'), n_rx
        click(p, '[data-asf=rx]'); click(p, '[data-asf=cond][data-v="3"]'); assert p.locator('.asres [data-ani]').count() == 1 and p.locator(f'.asres [data-ani="{ids[1]}"]').count() == 1
        click(p, '[data-asf=tags][data-v="tg-1"]'); assert p.locator('.asres [data-ani]').count() == 0
        click(p, '[data-asreset]'); n_all = p.locator('.asres [data-ani]').count(); assert n_all > 3
        p.select_option('[data-assort]', 'sick'); p.wait_for_timeout(300)
        first = p.evaluate("document.querySelector('.asres [data-ani]').dataset.ani")
        assert first in (ids[1], ids[2]) and 'chor' in p.inner_text('.asres .asx em'), p.inner_text('.asres')[:200]
        p.select_option('[data-assort]', 'zims'); p.wait_for_timeout(300)
        click(p, '[data-asdir]'); click(p, '[data-asfold]')
        p.locator('.asbody').evaluate('e => e.scrollTop = 0'); shot(p, f'asearch-list-{w}'); assert not overflow(p), overflow(p)
        # a row opens the card and closes the search
        p.locator(f'.asres [data-ani="{ids[1]}"]').first.click(); p.wait_for_timeout(300)
        assert p.evaluate(f"st.scr === 'card' && st.ani === '{ids[1]}' && !st.asr")
        p.close()
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors
print('OK asearch')
