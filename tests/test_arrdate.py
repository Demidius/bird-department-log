# arrdate.js: arrival form — «Data urodzenia» label under the age, «Data przybycia» at the bottom;
# «Urodzony w ZOO» + birth date → arrival date filled from it; a manual change wins. Reuses test_newui.py helpers.
import pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

ok = True
def chk(name, cond):
    global ok; ok &= bool(cond); print(("OK  " if cond else "BAD ") + name)

with sync_playwright() as pw:
    b = pw.chromium.launch(**CHROME, args=["--no-sandbox"])
    p = page(b)
    click(p, "[data-scr=more]"); click(p, "[data-scr=animals]"); click(p, "[data-arrive]")
    p.fill("#spin", "nikobar"); p.wait_for_timeout(300); click(p, "[data-spsel]"); click(p, '.arrto [data-mvopen]'); click(p, '.pltree [data-mvto]', 0)
    chk("bottom label is «Data przybycia»", 'Data przybycia' in p.evaluate("document.querySelector('.atseg').parentElement.textContent"))
    click(p, '[data-fv=am0][data-s=d]')
    chk("birth date labelled", p.locator('.adlab').inner_text().startswith('Data urodzenia'))
    p.fill('[data-in="fv.bd0"]', '2026-11-02'); p.locator('[data-in="fv.bd0"]').dispatch_event('change'); p.wait_for_timeout(400)
    chk("not born in zoo → no auto", p.locator('[data-atmode=dt]').get_attribute('aria-pressed') == 'true')
    click(p, '[data-fv=from][data-i="0"]')
    chk("born in zoo → date only", p.locator('[data-atmode=d]').get_attribute('aria-pressed') == 'true')
    chk("arrival = birth date", p.locator('[data-in=atd]').input_value() == '2026-11-02')
    chk("hint says from birth date", '= data urodzenia' in p.evaluate("document.querySelector('.atseg').parentElement.textContent"))
    p.fill('[data-in="fv.bd0"]', '2026-11-05'); p.locator('[data-in="fv.bd0"]').dispatch_event('change'); p.wait_for_timeout(400)
    chk("follows a new birth date", p.locator('[data-in=atd]').input_value() == '2026-11-05')
    n0 = p.evaluate("__mock.db.records.length"); click(p, "[data-save]", t=900)
    chk("saved arrived = born", p.evaluate("(a => a.arrived === '2026-11-05' && a.born === '2026-11-05')(__mock.db.collection.slice(-1)[0])"))
    chk("arrive record on birth date", p.evaluate(f"(r => r && new Date(r.event_at || r.at).toISOString().slice(0,10))(__mock.db.records.slice({n0}).find(r => r.f && r.f.k === 'arrive'))") in ('2026-11-05',))
    # manual change wins
    click(p, "[data-scr=more]"); click(p, "[data-scr=animals]"); click(p, "[data-arrive]")
    p.fill("#spin", "nikobar"); p.wait_for_timeout(300); click(p, "[data-spsel]"); click(p, '.arrto [data-mvopen]'); click(p, '.pltree [data-mvto]', 0)
    click(p, '[data-fv=from][data-i="0"]'); click(p, '[data-fv=am0][data-s=d]'); p.fill('[data-in="fv.bd0"]', '2026-11-02'); p.locator('[data-in="fv.bd0"]').dispatch_event('change'); p.wait_for_timeout(400)
    p.fill('[data-in=atd]', '2026-11-10'); p.fill('[data-in="fv.bd0"]', '2026-11-01'); p.locator('[data-in="fv.bd0"]').dispatch_event('change'); p.wait_for_timeout(400)
    chk("manual date kept", p.locator('[data-in=atd]').input_value() == '2026-11-10')
    for width in (320, 390):
        p.set_viewport_size(dict(width=width, height=844))
        chk(f"three modes in one row at {width}", p.eval_on_selector_all('.atseg button', "bs => bs.length === 3 && bs.every(b => b.offsetTop === bs[0].offsetTop && b.getBoundingClientRect().right <= innerWidth && b.scrollWidth <= b.clientWidth)"))
    click(p, '[data-atmode=none]')
    chk("no date input", not p.locator('[data-in=atd],[data-atpick]').count())
    click(p, '[data-atmode=d]')
    chk("manual date restored", p.locator('[data-in=atd]').input_value() == '2026-11-10')
    click(p, '[data-atmode=none]')
    p.fill('[data-in="note"]', 'test note')
    n1, count = p.evaluate("[__mock.db.records.length, __mock.db.collection.length]")
    click(p, "[data-save]", t=900)
    chk("undated card keeps birth date and note", p.evaluate(f"__mock.db.collection.length === {count}+1 && ((a) => !a.arrived && a.born === '2026-11-01' && a.note === 'test note')(__mock.db.collection.at(-1))"))
    chk("saved without journal entry", p.evaluate(f"__mock.db.records.slice({n1}).filter(r => r.f && r.f.k === 'arrive').length") == 0)
    shot(p, 'arrdate')
    chk("no errors", not [e for e in errors if 'fetching the script' not in e])
    print("ALL OK" if ok else "FAILED")
sys.exit(0 if ok else 1)
