// demo.js — the examples of the test department (testmode.js): demoFill() deletes everything in the department 'test' and adds made-up
// places, animals, medicines, tags, records of every kind, comments, notes, reminders and drawn pictures, all dated from today.
// A new kind of record → add an example here (tests/test_testmode.py checks that every kind of KINDS has one).
// Everything is invented: the medicines and doses do not exist, names carry «TEST».
const DEMO_DEP = 'test';
async function demoClear() {
  if (!inTest()) throw new Error('test mode only');
  const paths = D.ph.filter(p => p.department === DEMO_DEP).map(p => p.path);
  for (let i = 0; i < paths.length; i += 100) await sb.storage.from(BUCKET).remove(paths.slice(i, i + 100).flatMap(p => [p, thumbOf(p)]));
  for (const t of ['studies', 'records', 'collection', 'enclosures', 'drugs', 'card_tags']) must(await sb.from(t).delete().eq('department', DEMO_DEP));
  must(await sb.from('my_notes').delete().eq('created_by', me));      // only the notes and reminders made in the test mode
  must(await sb.from('notify_subs').delete().eq('created_by', me));   // are visible here (RLS)
}
// a drawn placeholder instead of a photo
const demoPicture = (text, hue) => new Promise((ok, no) => {
  const c = document.createElement('canvas'), W = c.width = 960, H = c.height = 720, g = c.getContext('2d');
  g.fillStyle = `hsl(${hue} 42% 78%)`; g.fillRect(0, 0, W, H);
  g.fillStyle = `hsl(${hue} 38% 62%)`; g.beginPath(); g.ellipse(W / 2, H + 60, W * .75, 260, 0, 0, 7); g.fill();
  g.fillStyle = `hsl(${hue} 45% 32%)`;
  g.beginPath(); g.ellipse(470, 380, 165, 105, -.25, 0, 7); g.fill();
  g.beginPath(); g.arc(610, 270, 66, 0, 7); g.fill();
  g.beginPath(); g.moveTo(668, 250); g.lineTo(742, 278); g.lineTo(666, 296); g.fill();
  g.beginPath(); g.moveTo(330, 390); g.lineTo(180, 480); g.lineTo(350, 460); g.fill();
  g.fillRect(450, 470, 9, 100); g.fillRect(505, 465, 9, 105);
  g.fillStyle = '#fff'; g.beginPath(); g.arc(628, 256, 10, 0, 7); g.fill();
  g.font = '700 44px sans-serif'; g.textAlign = 'center'; g.fillStyle = `hsl(${hue} 50% 20%)`; g.fillText('TEST · ' + text, W / 2, 90);
  c.toBlob(b => b ? ok(b) : no(new Error('img')), 'image/jpeg', .85);
});

function demoData() {
  const now = Date.now(), iso = ms => new Date(ms).toISOString(), day = n => ymd(today0() + n * DAY + DAY / 2);
  // n days ago at h:mm; today — never in the future
  const ago = (n, h = 9, m = 0) => { const d = new Date(today0() - n * DAY + DAY / 2); d.setHours(h, m, 0, 0); return Math.min(d.getTime(), now - 60000); };
  const hm = add => { const d = new Date(now + add * 60000); return `${String(d.getHours()).padStart(2, '0')}:${String(Math.floor(d.getMinutes() / 5) * 5).padStart(2, '0')}`; };
  const all = [...D.sp.values()], used = new Set();
  // the named species, else another one of its group (each only once: the animals' names must differ)
  const sp = (latin, group) => { const free = all.filter(s => !used.has(s.id)), s = free.find(s => s.latin === latin) || free.find(s => speciesGroup(s) === group) || free[0] || all[0]; used.add(s.id); return s; };
  const S = {koroniec: sp('Goura cristata', 'bird'), dudek: sp('Upupa epops', 'bird'), kraska: sp('Coracias garrulus', 'bird'), kulik: sp('Numenius arquata', 'bird'),
    czajka: sp('Vanellus vanellus', 'bird'), siniak: sp('Columba oenas', 'bird'), tukan: sp('Ramphastos dicolorus', 'bird'), kanczyl: sp('Tragulus javanicus', 'mammal'), pyton: sp('Python regius', 'reptile')};

  /* tags, places, medicines */
  const tag = (name, color, sort) => ({id: uuid(), department: DEMO_DEP, name, color, sort, created_by: me});
  const T = {watch: tag('TEST pilne', 0, 1), show: tag('TEST do pokazów', 3, 2), quar: tag('TEST kwarantanna', 5, 3)};
  const place = (name, ru, en, kind, parent, x = {}) => ({id: uuid(), department: DEMO_DEP, name, kind, parent_id: parent ? parent.id : null, area: '', size: '', capacity: null, active: true, note: '', names: [{l: 'ru', v: ru}, {l: 'en', v: en}], locked: [], created_by: me, ...x});
  const bld = place('TEST Budynek', 'TEST Здание', 'TEST Building', 'building');
  const P = {a: place('TEST Woliera 1', 'TEST Вольер 1', 'TEST Aviary 1', 'aviary', bld, {area: '24 m²', size: '6 × 4 × 3 m', capacity: 6, note: 'TEST: sucha gałąź po lewej, poidło przy drzwiach.'}), b: place('TEST Woliera 2', 'TEST Вольер 2', 'TEST Aviary 2', 'aviary', bld, {capacity: 20}),
    q: place('TEST Kwarantanna', 'TEST Карантин', 'TEST Quarantine', 'quarantine', bld), i: place('TEST Inkubator', 'TEST Инкубатор', 'TEST Incubator', 'incubator', bld), t: place('TEST Terrarium', 'TEST Террариум', 'TEST Terrarium', 'enclosure', bld),
    z: place('TEST Zagroda', 'TEST Загон', 'TEST Paddock', 'enclosure', null), x: place('TEST Klatka nieczynna', 'TEST Клетка (не используется)', 'TEST Cage (out of use)', 'cage', bld, {active: false})};
  const drug = (name, form, x) => ({id: uuid(), department: DEMO_DEP, name, substance: 'TEST (zmyślona substancja)', form, conc: '', routes: [0], maker: 'TEST', dose: 'TEST: dawka zmyślona, nie stosować', use: '', contra: '', storage: '', note: '', locked: [], created_by: me, ...x});
  const DR = [drug('TEST Lek A', 2, {use: 'TEST: przykład wskazań', storage: 'TEST: lodówka 2–8 °C', conc: 'TEST 1 mg/ml'}), drug('TEST Maść B', 5, {routes: [4], contra: 'TEST: przykład przeciwwskazań'})];

  /* animals */
  const an = (s, sfx, pl, x = {}) => ({id: uuid(), department: DEMO_DEP, name: `${s.name_pl || s.latin} - TEST ${sfx}`, species_id: s.id, sex: '', ring: '', chip: '', born: null, arrived: day(-400), origin: 'TEST ZOO', encl: pl.name, encl_at: iso(ago(200)), status: 'active', note: '', names: [], locked: [], grp: null, parents: [], tags: [], zims: '', kw: '', state: '', age_class: null, age_n: null, age_at: null, created_by: me, ...x});
  const korM = an(S.koroniec, 'samiec', P.a, {sex: 'm', ring: 'TEST-001', born: day(-1500), zims: 'TEST-Z1', kw: 'TEST-K1', locked: ['ring'], names: [{l: 'ru', v: 'ТЕСТ Самец'}], tags: [T.show.id]});
  const korF = an(S.koroniec, 'samica', P.a, {sex: 'f', ring: 'TEST-002', born: day(-1300)});
  const korJ = an(S.koroniec, 'młode', P.a, {born: day(-120), arrived: day(-120), origin: '', parents: [korM.id, korF.id], age_class: 'young', age_at: day(0)});
  const dudM = an(S.dudek, 'samiec', P.b, {sex: 'm', ring: 'TEST-003'}), dudF = an(S.dudek, 'samica', P.b, {sex: 'f', ring: 'TEST-004'});
  const kra = an(S.kraska, 'samica', P.q, {sex: 'f', ring: 'TEST-005', chip: 'TEST-900', tags: [T.watch.id], note: 'TEST: karta zwierzęcia w leczeniu.'});
  const kul = an(S.kulik, 'samiec', P.q, {sex: 'm', age_class: 'old', age_at: day(-30), tags: [T.watch.id]});
  const czG = an(S.czajka, 'grupa', P.b, {grp: {m: 2, f: 3, u: 1, j: 0}}), sinG = an(S.siniak, 'grupa nieliczona', P.b, {grp: {m: 0, f: 0, u: 0, j: 0, unk: true, about: 'ok. 20'}});
  const kanM = an(S.kanczyl, 'samiec', P.z, {sex: 'm', chip: 'TEST-901'}), kanF = an(S.kanczyl, 'samica', P.z, {sex: 'f', chip: 'TEST-902'}), kanJ = an(S.kanczyl, 'młode', P.z, {born: day(-20), arrived: day(-20), origin: '', parents: [kanM.id, kanF.id], age_class: 'young', age_at: day(0)});
  const pyt = an(S.pyton, 'samica', P.t, {sex: 'f', chip: 'TEST-903', age_class: 'num', age_n: 48, age_at: day(-10)});
  const tuk = an(S.tukan, 'nowy', P.q, {arrived: day(-5), encl_at: iso(ago(5, 11)), tags: [T.quar.id]});
  const outZ = an(S.tukan, 'przekazany', P.b, {status: 'out'}), outD = an(S.siniak, 'padły', P.b, {status: 'out'});
  const AN = [korM, korF, korJ, dudM, dudF, kra, kul, czG, sinG, kanM, kanF, kanJ, pyt, tuk, outZ, outD];

  /* records; the second list refers to the first (rx, of, feedPlan, plan) */
  const R1 = [], R2 = [], put = (list, k, a, f, note, at) => {
    f = {...f}; if (k === 'watch' || k === 'score') scReport(f);
    const native = NATIVE.includes(k) && k !== 'obs', r = {id: uuid(), department: DEMO_DEP, type: native ? k : 'obs', species_id: a && a.species_id || null, bird: a ? a.name : '—', event_at: iso(at), f: native || k === 'obs' ? f : {k, ...f}, note: note || '', created_by: me};
    if (a && a.kind) r.f.place = a.name; // a place, not an animal
    list.push(r); return r;
  };
  const r1 = (...x) => put(R1, ...x), r2 = (...x) => put(R2, ...x), general = n => ({scales: ['general'], ratings: [n]});
  // health: an injury, treatment with doses, a finished course, a planned one
  const inj = r1('injury', kra, {what: [0, 1], where: [3], sev: 1, seen: me}, 'TEST: utyka po lądowaniu, rana na skrzydle.', ago(6, 8, 20));
  const rx = r1('tstart', kra, {drug: DR[0].name, dose: 'TEST 1', route: 'p.o.', freq: 1, days: 14, times: ['08:00', hm(20)]}, 'TEST: leczenie po urazie.', ago(5, 7, 30));
  for (let i = 4; i >= 1; i--) for (const h of [8, 18]) if (!(i === 2 && h === 18)) r2('tdose', kra, {drug: DR[0].name, dose: 'TEST 1', route: 'p.o.', rx: rx.id}, '', ago(i, h, 5));
  const rx0 = r1('tstart', dudM, {drug: DR[1].name, dose: 'TEST', route: 'miejscowo', freq: 0, days: 5}, '', ago(40, 9));
  r2('tdose', dudM, {drug: DR[1].name, dose: 'TEST', route: 'miejscowo', rx: rx0.id}, '', ago(38, 9)); r2('tend', dudM, {drug: DR[1].name, rx: rx0.id, why: 1}, 'TEST: wyleczony.', ago(35, 9));
  r1('tstart', korM, {drug: DR[0].name, dose: 'TEST 2', route: 'p.o.', freq: 0, days: 3, from: day(2)}, 'TEST: zlecenie zaplanowane na później.', ago(0, 8));
  r1('proc', korM, {kind: [2, 4], res: 0, by: [nameOf(me)]}, 'TEST: kontrola okresowa.', ago(12, 10));
  [[90, 2.05], [60, 2.12], [30, 2.1], [12, 2.18], [2, 2.21]].forEach(([d, w]) => r1('weigh', korM, {w, wu: 'kg'}, '', ago(d, 10, 15)));
  [[21, 148], [14, 143], [7, 138], [1, 141]].forEach(([d, w]) => r1('weigh', kra, {w, wu: 'g'}, '', ago(d, 10, 30)));
  r1('stool', kanF, {scons: 1, smix: [1], scol: 0}, '', ago(6, 9)); r1('hnote', kra, {}, 'TEST: notatka w kategorii „Zdrowie”.', ago(3, 12));
  // observation: behaviour, scores, an open and a finished one, a mark, a request
  r1('obs', korF, {beh: [4, 5], tone: 0}, 'TEST: zaloty, znosi gałązki.', ago(8, 11)); r1('obs', czG, {beh: [6], tone: 0}, 'TEST: cała grupa kąpie się.', ago(1, 13)); r1('onote', czG, {}, 'TEST: notatka w kategorii „Obserwacja”.', ago(2, 14));
  const wa = r1('watch', kul, {why: 2, freq: 0, until: 3, scales: ['general'], times: ['08:00', '13:00', '18:00']}, 'TEST: apatia, obserwować kilka razy dziennie.', ago(12, 8));
  [[11, 1], [9, 1], [7, 2], [5, 2], [3, 2], [1, 3]].forEach(([d, n]) => r2('score', kul, {of: wa.id, ...general(n)}, '', ago(d, 9)));
  const wb = r1('watch', dudF, {why: 3, freq: 3, until: 1, scales: ['general']}, 'TEST: obserwacja zakończona.', ago(50, 9)); r2('score', dudF, {of: wb.id, ...general(0)}, '', ago(48, 9)); r2('wend', dudF, {of: wb.id}, 'TEST: bez zmian.', ago(46, 9));
  r1('course', kul, {c: 'noeffect'}, 'TEST: brak poprawy od tygodnia.', ago(2, 15));
  const eu = r1('euth', kul, {day: day(1)}, 'TEST: przykład wniosku, zwierzę nie istnieje.', ago(1, 16)); r2('euth_x', kul, {of: eu.id, act: 'move', to: day(3)}, '', ago(0, 7));
  // breeding: a sitting pair with extra feeding, hatched chicks, a birth
  r1('mate', korF, {with: korM.name, seen: 0}, '', ago(30, 7)); r1('lay', korF, {n: 1, nest: 0, cond: [0], next: 0}, 'TEST: jajo w gnieździe.', ago(27, 8));
  const inc = r1('incub', korF, {who: 2, n: 1, feedTimes: ['09:00', hm(40)], feedDuration: 'incub'}, 'TEST: wysiadują na zmianę.', ago(27, 9));
  for (let i = 3; i >= 1; i--) r2('feed_given', korF, {feedPlan: inc.id, feedDay: day(-i), feedTime: '09:00'}, '', ago(i, 9, 5));
  r1('incub', dudF, {who: 0, n: 5}, '', ago(38, 9)); const ha = r1('hatch', dudF, {n: 4, st: [0], par: [dudM.name, dudF.name]}, 'TEST: cztery pisklęta.', ago(21, 9)); r2('exq', dudF, {of: ha.id, ev: 'fledge'}, 'TEST: jeszcze w gnieździe.', ago(1, 9));
  r1('hatch', korF, {n: 1, st: [0], par: [korM.name, korF.name], kids: [korJ.name]}, '', ago(120, 9)); r1('fledge', korF, {n: 1, fly: 1}, '', ago(90, 9)); r1('bnote', korF, {}, 'TEST: notatka w kategorii „Rozród”.', ago(20, 9));
  r1('mate', kanF, {with: kanM.name, seen: 0}, '', ago(10, 8)); r1('birth', kanF, {n: 1, st: [0], care: 0, par: [kanM.name, kanF.name], kids: [kanJ.name]}, 'TEST: poród w nocy.', ago(20, 6));
  // keeping: transfer, diet, place, enrichment, feeding, arrival and departure
  r1('expo', kra, {from: P.a.name, to: P.q.name, why: 2, by: [nameOf(me)], byId: [me]}, 'TEST: izolacja na czas leczenia.', ago(6, 9)); r1('expo', korJ, {from: P.i.name, to: P.a.name, why: 0, by: [nameOf(me)], byId: [me]}, '', ago(90, 10));
  r1('diet', kra, {kind: [0, 3], what: 'TEST: bez owoców, + witaminy', until: 2, why: 0}, '', ago(5, 10));
  r1('env', P.a, {what: [3, 4], ani: [korM.name, korF.name, korJ.name]}, 'TEST: sprzątanie, nowe rośliny.', ago(4, 12)); r1('env', P.t, {what: [1], noani: 1}, 'TEST: wymiana żarówki grzewczej.', ago(9, 12));
  for (let i = 9; i >= 0; i--) r1('temp', P.t, {t: [28.5, 29, 27.5, 28, 30, 31, 29.5, 28, 27, 28.5][i]}, '', ago(i, 8));
  r1('enr', kanM, {kind: 0, item: 'TEST: wejście na wagę', react: [0, 3], dur: 10}, '', ago(3, 15)); r1('knote', P.a, {noani: 1}, 'TEST: notatka w kategorii „Utrzymanie”.', ago(4, 15));
  const fd = r1('feed', tuk, {feedTimes: ['10:00'], feedDuration: 5}, 'TEST: dokarmianie po transporcie.', ago(14, 9)); r2('feed_given', tuk, {feedPlan: fd.id, feedDay: day(-13), feedTime: '10:00'}, '', ago(13, 10)); r2('feed_end', tuk, {feedPlan: fd.id}, '', ago(10, 10));
  [[28, 4, 1], [21, 4, 1], [14, 2, 2], [7, 0, 4]].forEach(([d, ate, fact]) => r1('fed', pyt, {food: 'Szczur', fsize: 5, fstate: 1, fqty: 1, fqu: 'szt', ate, fact, fcond: ate ? 0 : 1, fhow: 0, ...(ate < 4 ? {frej: [1]} : {})}, ate ? '' : 'TEST: odmowa, przed linieniem.', ago(d, 17)));
  r1('arrive', tuk, {from: 0, org: 'TEST ZOO', to: P.q.name}, 'TEST: przybycie do kwarantanny.', ago(5, 11));
  r1('leave', outZ, {why: 2}, 'TEST: przekazany do innego ZOO.', ago(60, 12)); r1('leave', outD, {why: 0, cause: 3}, 'TEST: przyczyna nieznana.', ago(45, 8));
  // planned: overdue, today, a period with a counter, weekly, stool interval
  const pBath = r1('plan', pyt, {pk: 0, pm: 0, d: day(-3), ani: [pyt.name]}, 'TEST: zadanie po terminie, raz przeniesione.', ago(4, 9)); r1('plan', kanF, {pk: 1, pm: 0, d: day(0), wu: 'kg', ani: [kanF.name, kanM.name]}, 'TEST: zadanie na dziś.', ago(2, 9));
  const pPer = r1('plan', P.a, {pk: 2, pname: 'TEST przegląd obrączek', pm: 1, from: day(-2), to: day(4), ani: [korM.name, korF.name, korJ.name]}, '', ago(3, 9)); r2('proc', korM, {plan: pPer.id, occ: day(-2), pname: 'TEST przegląd obrączek', batch: uuid()}, '', ago(1, 10));
  r1('plan', pyt, {pk: 3, pm: 2, wd: [0, 3], s: day(-20), food: 'Szczur', fsize: 5, ani: [pyt.name]}, 'TEST: karmienie dwa razy w tygodniu.', ago(20, 9)); r1('plan', kanF, {pk: 4, pm: 5, gap: 3, gapUnit: 0, s: day(-10), ani: [kanF.name]}, '', ago(10, 9));
  r1('plan', kra, {pk: 2, pname: 'TEST próbka', sample: {mat: 0, lab: 'TEST'}, pm: 0, d: day(3), ani: [kra.name]}, '', ago(1, 9));
  r2('plan_x', pyt, {plan: pBath.id, occ: day(-3), act: 'move', to: day(-1)}, '', ago(3, 9)); r2('stool_delay', kanF, {parentPlan: R1.find(r => r.f.pk === 4).id, cycle: R1.find(r => r.f.k === 'stool').id, to: day(0)}, '', ago(2, 10));
  // the department's notes, weather, a weekly reminder
  r1('dept', null, {kind: 2}, 'TEST: dostawa karmy, przykład notatki.', ago(3, 9)); r1('dept', null, {kind: 3, rem: day(0)}, 'TEST: przecieka poidło, notatka z przypomnieniem.', ago(1, 9)); r1('dept', null, {kind: 1, rep: 1}, 'TEST: kontrola stacji, co tydzień.', ago(8, 9)); r1('dept', null, {kind: 5, t: 3, sky: 2, prec: [1], wind: 1}, '', ago(0, 7));

  const comments = [{id: uuid(), record_id: inj.id, parent_id: null, body: 'TEST: czy skrzydło jest złamane?', created_by: me}];
  comments.push({id: uuid(), record_id: inj.id, parent_id: comments[0].id, body: 'TEST: nie, tylko stłuczone.', created_by: me});
  const notes = [{id: uuid(), created_by: me, department: DEMO_DEP, type: 'obs', species_id: kra.species_id, bird: kra.name, event_at: iso(ago(1, 14)), f: {k: 'hnote', rem: day(0)}, note: 'TEST: prywatna notatka, widzi ją tylko autor.'}];
  const subs = [{id: uuid(), user_id: me, created_by: me, kind: 'an', target: kra.id, opts: {ev: ['rec', 'task']}}, {id: uuid(), user_id: me, created_by: me, kind: 'once', target: null, opts: {text: 'TEST: jednorazowe przypomnienie', at: iso(now + DAY), link: {k: 'an', id: tuk.id}}}];
  const photos = [['bird', korM.id, 'koroniec', 210], ['bird', kra.id, 'kraska', 190], ['encl', P.a.id, 'woliera 1', 110], ['record', inj.id, 'uraz', 10], ['drug', DR[0].id, 'lek A', 280]];
  // research (research.js): hand-rearing a chick from its day 15, five days of feedings with a morning weighing
  const own = {department: DEMO_DEP, created_by: me}, stu = {id: uuid(), ...own, kind: 'feeding', name: 'TEST Odchów ręczny', note: 'TEST: przykład badania, dane zmyślone.', unit: 'ml', status: 'active'};
  const sf = {id: uuid(), study_id: stu.id, ...own, name: 'TEST mieszanka', dry_g: 10, water_ml: 30, note: 'TEST: przykład opisu karmy.', sort: 0};
  const sa = {id: uuid(), study_id: stu.id, ...own, animal_id: korJ.id, animal_name: korJ.name, day1: day(-5), day1_no: 15};
  const se = [5, 4, 3, 2, 1].flatMap((d, i) => [7, 12, 17].map(h => ({id: uuid(), study_id: stu.id, ...own, participant_id: sa.id, food_id: sf.id, at: iso(ago(d, h)), given: 8 + i + (h === 7 ? 2 : 0), weight_g: h === 7 ? 180 + i * 9 : null})));
  const spl = {id: uuid(), study_id: stu.id, ...own, participant_id: null, day_from: day(0), day_to: null, times: ['07:00', '12:00', '17:00'], food_id: sf.id, amount: 12, remind: [], lead: 0};
  const research = {studies: [stu], study_foods: [sf], study_animals: [sa], study_entries: se, study_plans: [spl]};
  return {research, tags: Object.values(T), places: [[bld, P.z], [P.a, P.b, P.q, P.i, P.t, P.x]], drugs: DR, animals: [AN.filter(a => !a.parents.length), AN.filter(a => a.parents.length)], records: [R1, R2], comments, notes, subs, photos};
}
async function demoFill() {
  await demoClear();
  const d = demoData(), add = async (table, rows) => { for (let i = 0; i < rows.length; i += 200) must(await sb.from(table).insert(rows.slice(i, i + 200))); };
  // the database makes the ids of tags itself (no insert right on that column)
  const ids = new Map();
  for (const {id, ...row} of d.tags) ids.set(id, must(await sb.from('card_tags').insert(row).select('id').single()).id);
  for (const a of d.animals.flat()) a.tags = a.tags.map(t => ids.get(t));
  for (const l of d.places) await add('enclosures', l);
  await add('drugs', d.drugs);
  for (const l of d.animals) await add('collection', l);
  for (const l of d.records) await add('records', l);
  for (const c of d.comments) await add('comments', [c]);
  for (const [t, rows] of Object.entries(d.research)) await add(t, rows);
  await add('my_notes', d.notes); await add('notify_subs', d.subs);
  for (const [type, id, text, hue] of d.photos) await uploadPhoto(await demoPicture(text, hue), type, id);
}
