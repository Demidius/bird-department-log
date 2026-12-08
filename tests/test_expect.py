# expect.js: expected birth (mating + gestation) in the calendar and first in the animal card journal; gone after a birth.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    info = p.evaluate("""(() => {
      const animals = s => D.an.filter(a => a.species_id === s.id && !a.grp);
      const s = [...D.sp.values()].find(s => isMammal(s) && ['m', 'f'].every(sex => animals(s).some(a => a.sex === sex)));
      spInfo(s).gest_days = 150;
      const [m, f] = ['m', 'f'].map(sex => animals(s).find(a => a.sex === sex));
      window._m = m.id; window._f = f.id;
      const at = Date.now() - 150 * DAY;
      const R = (id, bird, withName, dt = 0) => D.rec.push({id, k: 'mate', type: 'obs', bird, sp: s.id, at: at + dt,
        created: at + dt, by: me, note: '', f: {k: 'mate', with: withName}});
      R('m0', m.name, '?', -DAY);
      if (expectedBirths().length) throw Error('Male without a known mother');
      R('m1', m.name, f.name, -DAY / 2);
      if (expectedBirths()[0]?.r.bird !== f.name) throw Error('Mother on a male-only record');
      R('f2', f.name); R('m2', m.name);
      return [m.name, f.name]; })()""")
    male, female = info
    births = p.evaluate("[...calEvents().values()].flat().filter(e => e.exp && e.r.k === 'mate').map(e => [e.r.id, e.r.bird, recWho(e.r)])")
    assert len(births) == 1 and births[0][:2] == ['f2', female] and 'Ojciec: ' + male in births[0][2], births
    assert p.evaluate("recDetails(D.rec.find(r => r.id === 'f2')).some(([k,v]) => k === 'Ojciec' && v === anById(_m).name)")
    assert p.evaluate("animalExpected(anById(_f)).filter(e => e.r.k === 'mate').length") == 1
    p.evaluate("go({scr: 'card', ani: window._f})"); p.wait_for_timeout(250); p.evaluate("document.querySelector('.guessrow').scrollIntoView({block: 'center'})"); p.wait_for_timeout(100); shot(p, 'ex_female')
    print("female journal first:", p.evaluate("(() => { const s = [...document.querySelectorAll('.sec')].find(x => /Dziennik/.test(x.textContent)).nextElementSibling; return [...s.children].slice(0, 3).map(e => e.innerText.replace(/\\n/g, ' | ')); })()"))
    p.evaluate("go({scr: 'card', ani: window._m})"); p.wait_for_timeout(250); shot(p, 'ex_male')
    assert p.locator('.stack .guessrow').count() == 0
    p.evaluate("go({scr: 'scard', sp: anById(window._m).species_id})"); p.wait_for_timeout(200)
    print("species gestation:", [t for t in p.locator('.ffacts div').all_inner_texts() if 'Ciąża' in t])
    p.evaluate("go({scr: 'now'})")
    p.locator('[data-exq="f2"][data-ans="1"]').first.click()
    assert p.evaluate("F().ani === _f && F().fv.par.includes(anById(_m).name) && F().fv.par.includes(anById(_f).name)")
    # a birth closes it
    p.evaluate("D.rec.push({id: 'b1', k: 'birth', type: 'birth', bird: anById(window._f).name, sp: anById(window._f).species_id, at: Date.now(), by: me, note: '', f: {k: 'birth', n: 1}})")
    assert p.evaluate("expectedBirths().length") == 0
    print("ERRORS:", [e for e in errors if 'fetching the script' not in e])
    b.close()
