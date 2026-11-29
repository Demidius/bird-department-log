# expect.js: expected birth (mating + gestation) in the calendar and first in the animal card journal; gone after a birth.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    info = p.evaluate("""(() => {
      const s = [...D.sp.values()].find(x => isMammal(x) && D.an.filter(a => a.species_id === x.id && !a.grp).length >= 2); spInfo(s).gest_days = 150;
      const [m, f] = D.an.filter(a => a.species_id === s.id && !a.grp);
      const R = (id, k, bird, at, ff = {}) => D.rec.push({id, k, type: 'obs', bird, sp: s.id, at, by: me, note: '', f: Object.assign({k}, ff)});
      R('m1', 'mate', m.name, Date.now() - 12 * DAY, {with: f.name}); R('m2', 'mate', m.name, Date.now() - 10 * DAY, {with: f.name});
      window._m = m.id; window._f = f.id; return [spName(s), m.name, f.name]; })()""")
    print("pair:", info)
    print("calendar expected births:", p.evaluate("[...calEvents().values()].flat().filter(e => e.exp && e.label.includes('poród')).map(e => [e.r.id, Math.round((e.at - Date.now()) / DAY)])"))
    p.evaluate("go({scr: 'card', ani: window._f})"); p.wait_for_timeout(250); p.evaluate("document.querySelector('.guessrow').scrollIntoView({block: 'center'})"); p.wait_for_timeout(100); shot(p, 'ex_female')
    print("female journal first:", p.evaluate("(() => { const s = [...document.querySelectorAll('.sec')].find(x => /Dziennik/.test(x.textContent)).nextElementSibling; return [...s.children].slice(0, 3).map(e => e.innerText.replace(/\\n/g, ' | ')); })()"))
    p.evaluate("go({scr: 'card', ani: window._m})"); p.wait_for_timeout(250); shot(p, 'ex_male')
    print("male expected rows:", p.locator('.stack .guessrow').count())
    p.evaluate("go({scr: 'scard', sp: anById(window._m).species_id})"); p.wait_for_timeout(200)
    print("species gestation:", [t for t in p.locator('.ffacts div').all_inner_texts() if 'Ciąża' in t])
    # a birth closes it
    p.evaluate("D.rec.push({id: 'b1', k: 'birth', type: 'birth', bird: anById(window._f).name, sp: anById(window._f).species_id, at: Date.now() - DAY, by: me, note: '', f: {k: 'birth', n: 1}})")
    print("after birth:", p.evaluate("[...calEvents().values()].flat().filter(e => e.exp && e.label.includes('poród')).length"))
    print("ERRORS:", [e for e in errors if 'fetching the script' not in e])
    b.close()
