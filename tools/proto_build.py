# Clickable prototype of the phone app: the real v2 code (inlined) on the test mock and sample data, in a phone frame,
# with a control strip (screen, language, data, network, theme). Output: one self-contained HTML page.
# Usage: python3 tools/proto_build.py <out.html>
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent; T = ROOT / 'tests'; SRC = ROOT / 'v2'
OUT = pathlib.Path(sys.argv[1]); OUT.parent.mkdir(parents=True, exist_ok=True)
snap = (ROOT / 'tools' / 'design_snap.py').read_text()
SEED_JS = (T / 'test_newui.py').read_text().split('SEED_JS = """', 1)[1].split('"""', 1)[0]
SAMPLE_JS = snap.split('SAMPLE_JS = """', 1)[1].split('"""', 1)[0].replace('return loadAll().then(render); })()', '})()')
def js(s): return s.replace('</script', '<\\/script')

POLY = "if (!(window.crypto && crypto.randomUUID)) { var c = window.crypto || {}; c.randomUUID = function () { return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (ch) { var r = Math.random() * 16 | 0; return (ch === 'x' ? r : (r & 3 | 8)).toString(16); }); }; }"
app = (ROOT / 'index.html').read_text()
app = re.sub(r'<link rel="(manifest|icon)"[^>]*>\n?', '', app)
app = app.replace('<link rel="stylesheet" href="v2/app.css">', '<style>' + (SRC / 'app.css').read_text() + '</style>')
BOOT = """
(function () {
  var P = window.__PROTO || {};
  try { Object.defineProperty(navigator, 'onLine', {get: function () { return !(window.__PROTO || {}).off; }}); } catch (x) {}
  var db = __mock.db, me = __mock.users[0].id;
  // switching the test mode reloads the app: the made-up database survives it in the page around the phone (until «Сначала» — another P.run)
  var saved = null; try { saved = JSON.parse(window.parent.__PROTO_DB || 'null'); } catch (x) {}
  if (saved && saved.run === P.run) { Object.assign(db, saved.db); __mock.users[0].id = me = saved.me; P.empty = true; window.__PROTO_RESTORED = 1; saved.files.forEach(function (f) { __mock.files.set(f[0], f[1]); }); } else saved = null;
  addEventListener('pagehide', function () { try { window.parent.__PROTO_DB = JSON.stringify({run: P.run, me: me, db: db, files: Array.from(__mock.files).filter(function (f) { return String(f[1]).indexOf('blob:'); })}); } catch (x) {} });
  if (!saved) db.profiles.push({id: me, login: 'demid', display_name: 'Demid', role: 'admin', active: true, departments: ['ptaszarnia', 'cites'], test_mode: false, created_at: new Date().toISOString()});
  // prototype only: the account sees both departments, and CITES has a sample building so the department choice can be tried
  var citesB = crypto.randomUUID();
  if (!saved) db.enclosures.push({id: citesB, name: 'CITES (przykład)', kind: 'building', department: 'cites', active: true, names: []},
    {id: crypto.randomUUID(), name: 'Terrarium 1 (przykład)', kind: 'aviary', parent_id: citesB, department: 'cites', active: true, names: []});
  if (!P.empty) {
    (""" + SEED_JS + """)(""" + json.dumps(json.loads((T / 'seed_v2.json').read_text()), ensure_ascii=False) + """);
    """ + SAMPLE_JS + """;
    // a day with all three calendar marks (records, expected by itself, to do): an incubation due today
    (function () { var A = db.collection, eb2 = A.find(function (a, i) { return i > 14 && a.status === 'active' && !a.grp && ((db.species.find(function (x) { return x.id === a.species_id; }) || {}).info || {}).group === 'bird'; });
      if (eb2) db.records.push({id: crypto.randomUUID(), type: 'incub', bird: eb2.name, species_id: eb2.species_id, f: {days: 18}, note: '', event_at: new Date(Date.now() - 18 * 864e5).toISOString(), created_by: me, created_at: new Date().toISOString()}); })();
    // research (research.js): one chick hand-reared from its day 6, two foods with pictures
    (function () {
      var A = db.collection.filter(function (a) { return a.status === 'active' && !a.grp && ((db.species.find(function (x) { return x.id === a.species_id; }) || {}).info || {}).group === 'bird'; });
      var par = A[9]; if (!par) return;
      var now = Date.now(), DAYMS = 864e5, Y = function (n) { var d = new Date(now - n * DAYMS); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      var c1 = Object.assign({}, par, {id: crypto.randomUUID(), name: par.name.replace(/ - .*$/, '') + ' - pisklę', sex: null, ring: '', born: Y(25), arrived: Y(20), tags: [], shared_history_ids: [], created_at: new Date(now - 21 * DAYMS).toISOString()}); db.collection.push(c1);
      var base = {department: c1.department || 'ptaszarnia', created_by: me, created_at: new Date(now - 21 * DAYMS).toISOString()}, sid = crypto.randomUUID(), mk = function (x) { return Object.assign({id: crypto.randomUUID()}, base, x); };
      db.studies.push(Object.assign({}, base, {id: sid, kind: 'feeding', name: 'Odchów ręczny — przykład', note: 'Dane przykładowe. Porównujemy dwie mieszanki i przyrost masy.', unit: 'ml', status: 'active', ended: null}));
      var pic = function (id, col, txt) { var path = me + '/food-' + id + '.jpg', src = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480"><rect width="480" height="480" fill="#dfe6da"/><ellipse cx="240" cy="270" rx="170" ry="120" fill="#fff"/><ellipse cx="240" cy="255" rx="140" ry="86" fill="' + col + '"/><text x="240" y="90" text-anchor="middle" font-family="sans-serif" font-size="34" font-weight="700" fill="#36423b">' + txt + '</text></svg>');
        db.photos.push({id: crypto.randomUUID(), owner_type: 'study_food', owner_id: id, path: path, width: 480, height: 480, created_by: me, created_at: base.created_at}); __mock.files.set(path, src); __mock.files.set(path.replace('.jpg', '_t.jpg'), src); };
      var f1 = mk({study_id: sid, name: 'Mieszanka A (przykład)', dry_g: 10, water_ml: 50, note: 'Rzadsza, pierwsze dni. Podawać ciepłą.', sort: 0}), f2 = mk({study_id: sid, name: 'Mieszanka B (przykład)', dry_g: 10, water_ml: 30, note: 'Gęstsza, od drugiego tygodnia.', sort: 1});
      db.study_foods.push(f1, f2); pic(f1.id, '#e2c58d', 'A'); pic(f2.id, '#c99a55', 'B');
      var c1p; [[c1, 6, 42, 1.075]].forEach(function (z, n) {
        var p = mk({study_id: sid, animal_id: z[0].id, animal_name: z[0].name, day1: Y(20), day1_no: z[1]}); db.study_animals.push(p); c1p = p;
        var w = z[2]; for (var d = 20; d >= 0; d--) { var i = 20 - d; w *= z[3] - i * .0021 + Math.sin(i * 1.9 + n) * .012;
          (i < 8 ? [6, 9, 12, 15, 18, 21] : [7, 11, 15, 19]).forEach(function (h, j) { var t = new Date(now - d * DAYMS); t.setHours(h, (i * 7 + j * 11) % 30, 0, 0); if (+t > now) return;
            db.study_entries.push(mk({study_id: sid, participant_id: p.id, food_id: i < 8 ? f1.id : f2.id, at: t.toISOString(), given: Math.round(w * (i < 8 ? .062 : .078) * (1 + Math.sin(i + j * 2) * .13) * 2) / 2, weight_g: j === (i % 7 === 3 ? 2 : 0) && i % 6 !== 4 ? Math.round(w * (i % 7 === 3 ? 1.06 : 1)) : null, weight_conf: i % 7 === 3 ? 1 : i % 7 === 5 ? 2 : 3})); }); }
      });
      // schedule: the last feeding time that has come is still open, so its card shows in «Teraz»; the next one is an hour and a half away
      var hm = function (ms) { var d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(Math.floor(d.getMinutes() / 5) * 5).padStart(2, '0'); }, day0 = Y(0);
      var E = db.study_entries = db.study_entries.filter(function (e) { return Date.parse(e.at) < now - 75 * 6e4; });
      // the plan of the past days: periods of four days, the portion a little above or below what was eaten
      [[20, 17], [16, 13], [12, 9], [8, 5], [4, 1]].forEach(function (z, k) { var a = new Date(Y(z[0]) + 'T00:00').getTime(), g = E.filter(function (e) { var t = Date.parse(e.at); return t >= a && t < a + 4 * DAYMS; }), m = g.reduce(function (n, e) { return n + e.given; }, 0) / g.length;
        var early = z[0] > 12; db.study_plans.push(mk({study_id: sid, participant_id: null, day_from: Y(z[0]), day_to: Y(z[1]), times: (early ? [6, 9, 12, 15, 18, 21] : [7, 11, 15, 19]).map(function (h) { return String(h).padStart(2, '0') + ':00'; }), food_id: early ? f1.id : f2.id, amount: Math.round((m + (k % 2 ? -.3 : .5)) * 2) / 2, amounts: null, remind: [], lead: 0, created_at: base.created_at})); });
      // today: the hours already fed, one that is due now and the next one; every feeding has its own portion
      var T = E.filter(function (e) { return Date.parse(e.at) >= new Date(day0 + 'T00:00').getTime(); }).map(function (e) { return String(new Date(e.at).getHours()).padStart(2, '0') + ':00'; }).concat([now - 12 * 6e4, now + 90 * 6e4].filter(function (t) { return new Date(t).getDate() === new Date(now).getDate(); }).map(hm)).sort();
      db.study_plans.push(mk({study_id: sid, participant_id: null, day_from: day0, day_to: null, times: T, food_id: f2.id, amount: null, amounts: T.map(function (t, i) { return i % 2 ? 9 : 10; }), remind: [me], lead: 0}));
      var En = E.filter(function (e) { return e.given && Date.parse(e.at) < now - 6 * 36e5; }), e1 = En[En.length - 1], e2 = En[En.length - 12]; e1.note = 'Je chętnie, sam otwiera dziób. Kał prawidłowy. (przykład)'; e2.note = 'Zjadł mniej niż zwykle, karma była chłodna. (przykład)'; pic(e1.id, '#8fae8b', 'Pisklę'); db.photos[db.photos.length - 1].owner_type = 'study_entry';
      db.study_entries.push(mk({study_id: sid, participant_id: c1p.id, food_id: null, at: new Date(now - 3 * DAYMS).toISOString(), given: null, weight_g: null, note: 'Pojawiły się pierwsze lotki. (przykład)'}));
      // two earlier chicks of the same species, finished: they make the average of the species
      [[70, 45, 44, 1.081, 5], [160, 134, 47, 1.077, 6]].forEach(function (z, n) { var id = crypto.randomUUID(), z0 = Object.assign({}, c1, {id: crypto.randomUUID(), name: c1.name + ' (przykład ' + (n + 1) + ')', born: Y(z[0]), arrived: Y(z[0] - z[4] + 1), status: 'out'}), f = mk({study_id: id, name: 'Mieszanka B (przykład)', dry_g: 10, water_ml: 30, note: '', sort: 0}), q = mk({study_id: id, animal_id: z0.id, animal_name: z0.name, day1: Y(z[0] - z[4] + 1), day1_no: z[4]});
        db.collection.push(z0); db.studies.push(Object.assign({}, base, {id: id, kind: 'feeding', name: 'Odchów ręczny — wcześniejszy ' + (n + 1) + ' (przykład)', note: '', unit: 'ml', status: 'done', ended: Y(z[0] - 29)})); db.study_foods.push(f); db.study_animals.push(q);
        var w = z[2]; for (var i = 0; i < 31 - z[4]; i++) { w *= z[3] - i * .0021 + Math.sin(i * 1.3 + n) * .01; [7, 11, 15, 19].forEach(function (h, j) { var t = new Date(now - (z[0] - z[4] + 1 - i) * DAYMS); t.setHours(h, 5, 0, 0);
          db.study_entries.push(mk({study_id: id, participant_id: q.id, food_id: f.id, at: t.toISOString(), given: Math.round(w * .076 * (1 + Math.sin(i + j) * .1) * 2) / 2, weight_g: j ? null : Math.round(w)})); }); } });
    })();
    // notifications (notify.js): another device of the account and a few subscriptions
    var nowI = new Date().toISOString(), tx = db.records.filter(function (r) { return r.type === 'tstart'; }).sort(function (x, y) { return y.event_at < x.event_at ? -1 : 1; })[0];
    var an0 = db.collection.find(function (a) { return a.status === 'active' && tx && a.name === tx.bird; }) || db.collection[1];
    db.push_devices.push({id: crypto.randomUUID(), user_id: me, label: 'Windows · Chrome', endpoint: null, keys: null, enabled: true, last_seen: new Date(Date.now() - 2 * 864e5).toISOString(), created_at: nowI});
    if (tx) db.notify_subs.push({id: crypto.randomUUID(), user_id: me, kind: 'task', target: tx.id, opts: {lead: 15}, created_at: nowI});
    db.notify_subs.push({id: crypto.randomUUID(), user_id: me, kind: 'an', target: an0.id, opts: {ev: ['rec', 'task']}, created_at: nowI});
    var tm = new Date(); tm.setDate(tm.getDate() + 1); tm.setHours(9, 0, 0, 0);
    db.notify_subs.push({id: crypto.randomUUID(), user_id: me, kind: 'once', target: an0.id, opts: {text: 'Zważyć pisklęta', at: tm.toISOString(), link: {k: 'an', id: an0.id}}, created_at: nowI});
  }
  try { localStorage.setItem('zoo-log-lang2', P.lang || 'pl'); localStorage.setItem('v2theme', P.theme || 'light'); } catch (x) {}
  var cl = supabase.createClient(), gs = cl.auth.getSession, ready = cl.auth.signInWithPassword({email: 'tester@example.com', password: 'secret123'});
  cl.auth.getSession = function () { return ready.then(function () { return gs(); }); };
})();
"""
app = re.sub(r'<script src="https://cdn\.jsdelivr[^>]*></script>', lambda m: '<script>' + POLY + '</script>\n<script>' + js((T / 'mock_supabase.js').read_text()) + '</script>\n<script>' + js(BOOT) + '</script>', app)
app = re.sub(r'<script src="v2/(js/[^"]+\.js)"></script>', lambda m: '<script>' + js((SRC / m.group(1)).read_text()) + '</script>', app)

CTRL = """
// prototype controls: the page around the phone sends commands with postMessage (works across origins)
(function () {
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  async function tap(sel, i) { var el = document.querySelectorAll(sel)[i || 0]; if (el) { el.click(); await wait(160); } return !!el; }
  var GO = {
    now: [['[data-scr=now]']], logs: [['[data-scr=logs]']], cal: [['[data-scr=cal]']], more: [['[data-scr=more]']], add: [['[data-scr=now]'], ['[data-fab]']],
    animal: [['[data-scr=more]'], ['[data-scr=animals]'], ['.scroll [data-ani]', 34]],
    place: [['[data-scr=more]'], ['[data-scr=places]'], ['[data-plc]', 2]],
    weather: [['[data-scr=now]'], ['[data-fab]'], ['[data-menu=free]'], ['[data-fv=kind][data-i="5"]']],
    arrive: [['[data-scr=more]'], ['[data-scr=animals]'], ['[data-arrive]']]
  };
  // language and theme as chosen around the phone (storage may be unavailable in the page's sandbox: keep them in memory too)
  var mem = {}, g0 = store.get, s0 = store.set, P = window.__PROTO || {};
  store.get = function (k) { return k in mem ? mem[k] : g0(k); }; store.set = function (k, v) { mem[k] = v; s0(k, v); };
  store.set('v2theme', P.theme || 'light'); store.set('zoo-log-lang2', P.lang || 'pl'); lang = P.lang || 'pl'; applyTheme(); render();
  addEventListener('message', async function (e) {
    var m = e.data || {}; if (!m.proto) return;
    if (m.cmd === 'go' && GO[m.k]) {
      st.add = null; st.ed = null; st.tmenu = null; st.wmenu = null; st.msheet = ''; st.uform = null; st.cf = ''; render(); await wait(60);
      for (var i = 0; i < GO[m.k].length; i++) { var s = GO[m.k][i]; if (!(await tap(s[0], s[1])) && s[0].indexOf('.scroll') === 0) await tap('.scroll [data-ani]'); }
    }
    if (m.cmd === 'lang') { lang = m.v; store.set('zoo-log-lang2', lang); render(); }
    if (m.cmd === 'theme') { store.set('v2theme', m.v); applyTheme(); render(); }
    if (m.cmd === 'off') { window.__PROTO.off = m.v; dispatchEvent(new Event(m.v ? 'offline' : 'online')); }
  });
})();
"""
app = re.sub(r'<script>if \(\'serviceWorker\'[^<]*</script>\n?', '', app)
app = app.replace('</body>', '<script>' + js(CTRL) + '</script>\n</body>')
app = app.replace('<head>', '<head>\n<script>window.__PROTO = __CFG__;</script>', 1)
assert 'src="v2/js/' not in app and '<script src="https://cdn.jsdelivr' not in app

TOKENS = '\n'.join((SRC / 'app.css').read_text().split('\n')[1:4])  # light, dark and size tokens

PAGE = """<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Журнал отдела птиц — прототип (сайт 23.11)</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@500;600;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
""" + TOKENS + """
*{box-sizing:border-box}
html,body{margin:0;background:var(--soft);color:var(--ink);font:14px/1.45 var(--font-text)}
.ctl{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;padding:10px 16px;background:var(--card);box-shadow:var(--shadow-card)}
.ctl .grp{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
.ctl b{font:700 11px/1 var(--font-text);letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin-right:4px}
.ctl button{min-height:34px;padding:0 11px;border:1.5px solid var(--ctl-line);border-radius:999px;background:var(--card);color:var(--ink);font:600 13px/1 var(--font-text);cursor:pointer}
.ctl button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:var(--bg)}
.ctl button:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.wrap{display:flex;flex-wrap:wrap;gap:28px;justify-content:center;align-items:flex-start;padding:22px 16px 40px}
#stage{flex:none}
.phone{width:414px;height:868px;padding:12px;border-radius:52px;background:#101512;box-shadow:0 18px 50px rgba(0,0,0,.25);transform-origin:top center}
.phone iframe{display:block;width:390px;height:844px;border:0;border-radius:40px;background:var(--bg)}
.notes{flex:1 1 320px;max-width:460px;font-size:14px;color:var(--ink-2)}
.notes h1{margin:0 0 6px;font:800 22px/1.2 var(--font-display);color:var(--ink)}
.notes h2{margin:18px 0 6px;font:800 15px/1.25 var(--font-display);color:var(--ink)}
.notes p{margin:0 0 8px}.notes ul{margin:0;padding-left:18px}.notes li{margin:0 0 6px}.notes b{color:var(--ink)}
.notes .muted{color:var(--muted);font-size:13px}
@media (max-width:700px){.ctl{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;padding:8px 10px}.ctl .grp{flex-wrap:nowrap;flex:none}.wrap{padding:12px 0 30px}.notes{padding:0 16px}}
.phone.bare{padding:0;border-radius:0;background:none;box-shadow:none}.phone.bare iframe{border-radius:0}
.phone.pc{width:1380px;height:840px;padding:10px;border-radius:20px}.phone.pc iframe{width:1360px;height:820px;border-radius:12px}
.phone.tab{width:844px;height:1204px;padding:12px;border-radius:36px}.phone.tab iframe{width:820px;height:1180px;border-radius:24px}
.phone.tabh{width:1204px;height:844px;padding:12px;border-radius:36px}.phone.tabh iframe{width:1180px;height:820px;border-radius:24px}
body.pcmode .notes{display:none}
</style>
</head>
<body>
<div class="ctl" role="toolbar" aria-label="Управление прототипом">
 <div class="grp"><b>Экран</b><button data-go="now">Сейчас</button><button data-go="add">+ Запись</button><button data-go="logs">Журнал</button><button data-go="cal">Календарь</button><button data-go="more">Ещё</button><button data-go="animal">Животное</button><button data-go="place">Вольер</button><button data-go="weather">Погода</button><button data-go="arrive">Поступление</button></div>
 <div class="grp"><b>Устройство</b><button data-dev="phone">Телефон</button><button data-dev="tab">Планшет ↕</button><button data-dev="tabh">Планшет ↔</button><button data-dev="pc">Компьютер</button></div>
 <div class="grp"><b>Ноутбук / ПК</b><button data-dev="pc1280" title="экран 1280×720, окно браузера ≈1280×590">1280×720</button><button data-dev="pc1366" title="экран 1366×768, окно браузера ≈1366×640">1366×768</button><button data-dev="pc1440" title="экран 1440×900, окно браузера ≈1440×770">1440×900</button><button data-dev="pc1536" title="1920×1080 с масштабом 125 % (частый ноутбук на Windows), окно ≈1536×730">1536×864</button><button data-dev="pc1920" title="экран 1920×1080, окно браузера ≈1920×950">1920×1080</button></div>
 <div class="grp"><b>Язык</b><button data-lang="pl">PL</button><button data-lang="ru">RU</button><button data-lang="en">EN</button></div>
 <div class="grp"><b>Данные</b><button data-empty="0">База</button><button data-empty="1">Пусто</button></div>
 <div class="grp"><b>Сеть</b><button data-off="0">Есть</button><button data-off="1">Нет</button></div>
 <div class="grp"><b>Тема</b><button data-th="light">Светлая</button><button data-th="dark">Тёмная</button></div>
 <div class="grp"><button data-reset="1">Сначала</button></div>
</div>
<div class="wrap">
 <div id="stage"><div class="phone" id="phone"><iframe id="app" title="Приложение «Журнал отдела птиц»"></iframe></div></div>
 <div class="notes">
  <h1>Прототип — как сайт сейчас</h1>
  <p>Внутри телефона — настоящий код приложения на тестовых данных отдела: всё нажимается, формы сохраняются, «назад» и переходы работают как на сайте. Записи живут до перезагрузки страницы, в базу ничего не уходит.</p>
  <h2>Что есть на сайте (23.11)</h2>
  <ul>
   <li><b>Сейчас</b> — лечение, наблюдения, задачи отдела; «Подать», оценка 1–5, «Сделано» прямо в карточке.</li>
   <li><b>«+»</b> → животное / вольер / свободная запись → «Что записать?» → форма по типу; несколько животных — общее поле и по каждой особи.</li>
   <li><b>Роды и выклев</b> — родители и кто родился; родители попадают в карточку детёныша.</li>
   <li><b>Вольер</b> — «Указать температуру» и график в карточке (7 / 30 / 90 дней / всё).</li>
   <li><b>Свободная запись → Погода</b> — температура, небо, осадки, ветер, явления.</li>
   <li><b>Группа без точной численности</b> — в поступлении и правке карточки, «примерно сколько».</li>
   <li><b>Комментарии</b> к записям с ответами; править запись может автор и администратор.</li>
   <li><b>Кнопка «обновить»</b> рядом с аккаунтом — данные обновляются сами, кнопка подсвечивается, если новое не загрузилось.</li>
   <li><b>Календарь</b>, <b>журнал</b> с фильтрами, <b>Ещё</b> — животные, вольеры, виды, пропущенные данные, журнал изменений, пользователи, тема и язык.</li>
  </ul>
  <h2>Как пользоваться</h2>
  <p>Кнопки сверху — быстрый переход к экрану и переключатели: язык, пустая база, нет сети, тема. «Сначала» возвращает исходные данные.</p>
  <p class="muted">Замечания пиши в чат по экранам: что убрать, что крупнее, что не так по смыслу.</p>
 </div>
</div>
<!-- ПРАВКИ МАКЕТА: всё, что меняем в дизайне, пишем только сюда — CSS и JS поверх кода сайта (правка через edit_version).
     На сайт переносится только по команде «переносим на сайт»; после переноса блоки очищаются. -->
<script type="text/plain" id="design-css">
/* правки макета: CSS */
</script>
<script type="text/plain" id="design-js">
// правки макета: JS (выполняется в приложении после его кода; можно оборачивать функции, как модули-расширения)
</script>
<script>
const APP = """ + json.dumps(app, ensure_ascii=False).replace('</', '<\\/') + """;
window.__PROTO = {lang: 'pl', theme: 'light', empty: false, off: false};
const fr = document.getElementById('app'), phone = document.getElementById('phone');
// srcdoc, not a blob: URL — it is covered by the page's own policy and needs no extra frame permission
function load() {
  window.__PROTO.run = Date.now();
  const css = document.getElementById('design-css').textContent, dj = document.getElementById('design-js').textContent;
  let doc = APP.replace('__CFG__', JSON.stringify(window.__PROTO)); const i = doc.lastIndexOf('</body>');
  doc = doc.slice(0, i) + '<style>' + css + '</style><script>' + dj.replace(/<\\/script/gi, '<\\\\/script') + '<\\/script>' + doc.slice(i);
  fr.srcdoc = doc; mark();
}
const send = (cmd, extra) => { try { fr.contentWindow.postMessage(Object.assign({proto: 1, cmd}, extra), '*'); } catch (x) {} };
function mark() {
  const P = window.__PROTO;
  document.querySelectorAll('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === P.lang));
  document.querySelectorAll('[data-th]').forEach(b => b.setAttribute('aria-pressed', b.dataset.th === P.theme));
  document.querySelectorAll('[data-empty]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.empty === '1') === P.empty));
  document.querySelectorAll('[data-off]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.off === '1') === P.off));
  document.documentElement.dataset.theme = P.theme;
  document.querySelectorAll('[data-dev]').forEach(b => b.setAttribute('aria-pressed', b.dataset.dev === (document.body.dataset.dev || 'phone')));
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, P = window.__PROTO;
  if (d.go) return send('go', {k: d.go});
  if (d.lang) { P.lang = d.lang; send('lang', {v: d.lang}); }
  if (d.th) { P.theme = d.th; send('theme', {v: d.th}); }
  if (d.off) { P.off = d.off === '1'; send('off', {v: P.off}); }
  if (d.empty) { P.empty = d.empty === '1'; load(); }
  if (d.reset) { P.empty = false; P.off = false; load(); }
  if (d.dev) { document.body.dataset.dev = d.dev; document.body.classList.toggle('pcmode', d.dev.startsWith('pc') || d.dev === 'tabh'); fit(); }
  mark();
});
// laptop / PC sizes: the browser window inside (screen minus the browser's own bars)
const PCV = {pc1280: [1280, 590], pc1366: [1366, 640], pc1440: [1440, 770], pc1536: [1536, 730], pc1920: [1920, 950]};
function fit() {
  const dv = document.body.dataset.dev || 'phone', lap = PCV[dv];
  fr.style.width = lap ? lap[0] + 'px' : ''; fr.style.height = lap ? lap[1] + 'px' : '';
  if (lap) {
    phone.classList.remove('bare', 'tab', 'tabh'); phone.classList.add('pc');
    const W0 = lap[0] + 20, H0 = lap[1] + 20, s = Math.min(1, (innerWidth - 32) / W0), st = document.getElementById('stage');
    phone.style.width = W0 + 'px'; phone.style.height = H0 + 'px'; phone.style.transformOrigin = 'top left'; phone.style.transform = s < 1 ? `scale(${s})` : '';
    st.style.width = (W0 * s) + 'px'; st.style.height = (H0 * s) + 'px'; return;
  }
  phone.style.width = ''; phone.style.height = '';
  const dev = dv, pc = dev === 'pc', tab = dev === 'tab', tabh = dev === 'tabh', bare = dev === 'phone' && innerWidth < 500, W0 = pc ? 1380 : tabh ? 1204 : tab ? 844 : bare ? 390 : 414, H0 = pc ? 840 : tabh ? 844 : tab ? 1204 : bare ? 844 : 868, st = document.getElementById('stage');
  phone.classList.toggle('bare', bare); phone.classList.toggle('pc', pc); phone.classList.toggle('tab', tab); phone.classList.toggle('tabh', tabh);
  const avail = innerHeight - document.querySelector('.ctl').offsetHeight - (bare ? 0 : 40);
  const s = bare ? Math.min(1, innerWidth / W0) : pc || tabh ? Math.min(1, (innerWidth - 32) / W0) : Math.min(1, Math.max(tab ? 0.3 : 0.5, Math.min(avail / H0, (innerWidth - 32) / W0)));
  phone.style.transformOrigin = 'top left'; phone.style.transform = s < 1 ? `scale(${s})` : ''; st.style.width = (W0 * s) + 'px'; st.style.height = (H0 * s) + 'px';
}
addEventListener('resize', fit); fit(); load();
</script>
</body>
</html>
"""
OUT.write_text(PAGE)
print(OUT, len(PAGE))
