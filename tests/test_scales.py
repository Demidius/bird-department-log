# New observations must explicitly choose a scale. Contextual defaults can be replaced.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    for width, language in [(320,'ru'), (390,'pl'), (1440,'en')]:
        p = page(b, width, 844)
        p.evaluate("""l => {
          lang=l; document.documentElement.dataset.theme='dark';
          go({scr:'card', ani:D.an.find(a=>a.status!=='out'&&!a.grp&&isBird(spBy(a.species_id))).id});
        }""", language)
        click(p, '[data-add=an]'); click(p, '[data-kind=watch]')
        click(p, '[data-fv=why][data-i="0"]')
        assert p.input_value('[data-scale]') == ''
        click(p, '[data-save]')
        assert p.evaluate("F().err === scPick()")
        p.select_option('[data-scale]', 'general')
        click(p, '[data-sc-more]'); p.select_option('[data-scale="1"]', 'stool')
        click(p, '[data-save]', t=600)
        wid = p.evaluate("D.rec.findLast(r=>r.k==='watch' && r.f.scales?.length===2).id")
        p.evaluate("id=>go({scr:'rcard',rec:id})", wid)
        click(p, '.rcact [data-score]')
        assert p.locator('.sc-options').count() == 2
        click(p, '[data-sc-answer="0"][data-index="0"]'); click(p, '[data-save]')
        assert p.evaluate("!!F().err")
        click(p, '[data-sc-answer="1"][data-index="-1"]')
        assert p.evaluate("Array.from(document.querySelectorAll('.sc-answer')).every(b=>b.scrollWidth<=b.clientWidth+1)")
        shot(p, 'scales_' + language)
        click(p, '[data-save]', t=600)
        assert p.evaluate("id=>D.rec.some(r=>r.k==='score' && r.f.of===id && r.f.ratings.join()==='0,-1')", wid)
        p.evaluate("""id=>{
          newAdd({kind:'injury',step:'form',ani:anByName(D.rec.find(r=>r.id===id).bird).id,fv:{what:[0]}});
          render();
        }""", wid)
        click(p, '[data-fv=watch]')
        assert p.input_value('[data-scale]') == 'general'   # only «general» and «stool» are offered (19.12.2026)
        p.select_option('[data-scale]', 'stool')
        click(p, '[data-save]', t=600)
        assert p.evaluate("D.rec.filter(r=>r.k==='watch').at(-1).f.scales[0]==='stool'")
    b.close()
assert not [e for e in errors if 'fetching the script' not in e], errors

# only the two scales are offered
