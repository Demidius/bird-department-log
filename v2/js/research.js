// research.js — «Badania» (owner's request, 25.12.2026): studies of several types, each with its own data, charts and report.
// The first type is 'feeding' — «Odchów ręczny» (a chick fed by people, not by its parents): foods (grams per ml of water, description, photos), participants with their first
// day (date + the number of that day, so a study may begin on day 15) and entries (date, time, food given, weight; either of the two may be empty).
// Tables (migration 20261225_research.sql): studies, study_foods, study_animals, study_entries; photos owner_type 'study_food', 'study_entry'.
// study_entries.note — a comment to a feeding or a weighing, or on its own (then given and weight_g are null and note is '' if there are only photos).
// Without the tables (rsOn = false) nothing shows. Not records: the journal, the calendar and e-mail reports stay free of single feedings.
//   • «Więcej → Badania» (PC: also in the left menu): list (st.scr 'studies') → card (st.scr 'rscard', st.rsId; chosen animal st.rsAni);
//   • the animal card: a fold «Badania», only if the animal takes part in one (rsBlock);
//   • weights of a study are points of the animal's «Wykres masy» as well (rsWeights, used by weightchart.js);
//   • forms: st.rsf — the study, st.rse — the entries (several rows for every participant, like «Ważenie»); PDF — rsDoc.
// A new type: a line in RS_TYPES + its own form / card / report parts where 'feeding' is used now.
// Loads after ids.js / weightchart.js, before demo.js.
BirdLog.icons.flask = BirdLog.icons.flask || '<path d="M9 3h6"/><path d="M10 3v6.5L4.8 18a2 2 0 0 0 1.7 3h11a2 2 0 0 0 1.7-3L14 9.5V3"/><path d="M7.5 15h9"/>';
if (typeof WIN_TINT !== 'undefined') { WIN_TINT.studies = 'rec'; WIN_TINT.rscard = 'rec'; }
// one: the study is about a single animal (hand-rearing — one chick, owner 25.12.2026); without it a study may have several participants
const RS_TYPES = {feeding: {icon: 'bowl', one: true, n: () => L('Odchów ręczny', 'Выкармливание человеком', 'Hand-rearing'), d: () => L('Pisklę karmi człowiek, nie rodzice', 'Птенца кормит человек, а не родители', 'The chick is fed by people, not by its parents')}};
let rsOn = false;
D.rs = []; D.rsf = []; D.rsa = []; D.rse = [];
const rsLoad = (table, k, order) => async () => { try { D[k] = await fetchAll(table, order); if (k === 'rs') rsOn = true; } catch (x) { D[k] = []; if (k === 'rs') rsOn = false; } };
LOAD.studies = rsLoad('studies', 'rs', 'created_at');
LOAD.study_foods = rsLoad('study_foods', 'rsf', 'sort');
LOAD.study_animals = rsLoad('study_animals', 'rsa', 'created_at');
LOAD.study_entries = rsLoad('study_entries', 'rse', 'at');

/* ---------- data ---------- */
const rsBy = id => D.rs.find(s => s.id === id);
const rsFoods = id => D.rsf.filter(f => f.study_id === id).sort((a, b) => a.sort - b.sort);
const rsParts = id => D.rsa.filter(p => p.study_id === id);
const rsPart = id => D.rsa.find(p => p.id === id);
const rsOfAnimal = a => D.rsa.filter(p => p.animal_id === a.id).map(p => ({p, s: rsBy(p.study_id)})).filter(x => x.s).sort((x, y) => (x.s.status === 'done') - (y.s.status === 'done') || (y.p.day1 < x.p.day1 ? -1 : 1));
const rsPName = p => { const a = anById(p.animal_id); return a ? anLine(a) : p.animal_name || '—'; };
const rsMs = d => new Date(d + 'T12:00').getTime();
// days are counted from hatching when the card has the birth date: the hatching day is day 1 (owner, 25.12.2026). Counted live, so a date
// added or corrected on the card later moves the numbers too. Without it — the number typed in the form (study_animals.day1_no).
const rsBorn = id => { const a = anById(id); return a && a.born ? String(a.born).slice(0, 10) : ''; };
const rsLife = (id, day1) => { const b = rsBorn(id); if (!b || !day1 || b > day1) return null; return Math.round((rsMs(day1) - rsMs(b)) / DAY) + 1; };
const rsN0 = p => rsLife(p.animal_id, p.day1) ?? p.day1_no;
const rsNoOf = (p, ms) => rsN0(p) + Math.round((midnight(ms) - midnight(rsMs(p.day1))) / DAY);
const rsDateOf = (p, no) => ymd(rsMs(p.day1) + (no - rsN0(p)) * DAY); // noon + whole days: a clock change cannot move the date
const rsT = e => new Date(e.at).getTime();
const rsEntries = p => D.rse.filter(e => e.participant_id === p.id).sort((a, b) => rsT(a) - rsT(b));
const rsNum = (v, d = 1) => Number(v).toLocaleString(LOC(), {maximumFractionDigits: d});
const rsQ = (s, v) => v == null ? '—' : `${rsNum(v)} ${s.unit}`;
const rsG = v => v == null ? '—' : `${rsNum(v)} g`;
const rsD = v => (v > 0 ? '+' : v < 0 ? '−' : '±') + rsNum(Math.abs(v)) + ' g';
const rsDayW = () => L('Dzień', 'День', 'Day');
const rsMix = f => f.dry_g == null ? '' : f.water_ml == null ? `${rsNum(f.dry_g, 2)} g` : L(`${rsNum(f.dry_g, 2)} g na ${rsNum(f.water_ml, 2)} ml wody`, `${rsNum(f.dry_g, 2)} г на ${rsNum(f.water_ml, 2)} мл воды`, `${rsNum(f.dry_g, 2)} g per ${rsNum(f.water_ml, 2)} ml of water`);
const rsCanEdit = e => isAdmin() || (canWrite() && e.created_by === me);
// how far a weighing can be trusted (owner, 26.12.2026): on an empty gut in the morning — high, in the day after food — lower. study_entries.weight_conf
// 3 high (null too), 2 medium, 1 low. RS_CONF.k — its share in the average of the species: a low one weighs a quarter of a high one
const RS_CONF = {3: {k: 1, n: () => L('Wysoka', 'Высокая', 'High')}, 2: {k: .5, n: () => L('Średnia', 'Средняя', 'Medium')}, 1: {k: .25, n: () => L('Niska', 'Низкая', 'Low')}};
const rsConf = e => RS_CONF[e.weight_conf] ? Number(e.weight_conf) : 3;
const rsConfTx = c => c === 2 ? L('średnia wiarygodność', 'средняя достоверность', 'medium reliability') : c === 1 ? L('niska wiarygodność', 'низкая достоверность', 'low reliability') : '';
// one row per day with data: food of the whole day, number of feedings, the most reliable weighing of the day (the first of equal ones), c — its reliability
function rsDays(p) {
  const M = new Map();
  for (const e of rsEntries(p)) {
    const no = rsNoOf(p, rsT(e)); if (!M.has(no)) M.set(no, {no, date: rsDateOf(p, no), q: null, n: 0, w: null, c: 0, list: []});
    const d = M.get(no); d.list.push(e);
    if (e.given != null) { d.q = (d.q || 0) + Number(e.given); d.n++; }
    if (e.weight_g != null && rsConf(e) > d.c) { d.w = Number(e.weight_g); d.c = rsConf(e); }
  }
  const out = [...M.values()].sort((a, b) => a.no - b.no); let pw = null;
  for (const d of out) { d.dw = d.w != null && pw != null ? d.w - pw : null; if (d.w != null) pw = d.w; }
  return out;
}
// the animal's weights from its studies, as points of «Wykres masy» (weightchart.js wcPoints)
const rsWeights = a => rsOfAnimal(a).flatMap(({p, s}) => rsEntries(p).filter(e => e.weight_g != null).map(e => ({r: {id: 'rs:' + p.id, k: 'weigh', f: {}, note: s.name, by: e.created_by, at: rsT(e)}, at: rsT(e), g: Number(e.weight_g)})));

/* ---------- charts: 'both' — food per day (bars) and weight (line); 'food' — every feeding; 'mass' — every weighing ---------- */
const RSC = {W: 360, H: 226, t: 14, b: 38};
function rsStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x || 1))), m = x / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; }
// four equal steps with round numbers, from zero for food and close to the data for weight
function rsScale(vals, zero) {
  let lo = zero ? 0 : Math.min(...vals), hi = Math.max(...vals); if (hi <= lo) { if (!zero) lo = Math.max(0, lo - 2); hi = lo + 4; }
  let st0 = rsStep((hi - lo) / 4), a = Math.floor(lo / st0) * st0;
  while (a + 4 * st0 < hi) { st0 = rsStep(st0 * 1.01); a = Math.floor(lo / st0) * st0; }
  return {lo: a, hi: a + 4 * st0, step: st0};
}
// the plan of a day (studyplan.js) and a day without entries that has one
const rsPlan = (p, no) => typeof rspPlanDay === 'function' ? rspPlanDay(p, rsDateOf(p, no)) : null;
const rsBlank = (p, no) => ({no, date: rsDateOf(p, no), q: null, n: 0, w: null, dw: null, list: []});
const rsPlanTx = (s, pl) => pl ? `${L('plan', 'план', 'plan')} ${pl.q == null ? '' : rsQ(s, pl.q) + ', '}${pl.n}×` : '';
// the average of the species (owner, 26.12.2026): the other hand-reared chicks of the same species, day by day from hatching — this chick itself is not
// counted. Food only from studies in the same unit; the unfinished today of a running study is left out. A weight counts by its reliability
// (RS_CONF.k). {n: chicks, D: Map(day → {q, nq, w, nw})}
function rsAvg(p, s) {
  const a = anById(p.animal_id), M = new Map(), today = ymd(Date.now()); let n = 0; if (!a || !a.species_id) return {n, D: M};
  for (const o of D.rsa) {
    const b = o.id !== p.id && o.animal_id !== p.animal_id && anById(o.animal_id), z = b && b.species_id === a.species_id && rsBy(o.study_id); if (!z || z.kind !== s.kind) continue;
    let any = 0;
    for (const d of rsDays(o)) { const q = d.q != null && z.unit === s.unit && !(z.status !== 'done' && d.date === today) ? d.q : null; if (q == null && d.w == null) continue;
      any = 1; const m = M.get(d.no) || {q: 0, nq: 0, w: 0, nw: 0, kw: 0}; if (q != null) { m.q += q; m.nq++; } if (d.w != null) { const k = RS_CONF[d.c].k; m.w += d.w * k; m.kw += k; m.nw++; } M.set(d.no, m); }
    n += any;
  }
  for (const m of M.values()) { m.q = m.nq ? m.q / m.nq : null; m.w = m.nw ? m.w / m.kw : null; delete m.kw; }
  return {n, D: M};
}
const rsAvgOn = () => store.get('v2rsavg-' + (me || '')) === '1';
const rsAvgOf = (p, s) => rsAvgOn() ? rsAvg(p, s) : null;
const rsAvgTx = (s, av, no) => { const m = av && av.D.get(no); if (!m) return ''; return `${L('średnia gatunku', 'среднее по виду', 'species average')}: ${[m.q != null ? rsQ(s, m.q) : '', m.w != null ? rsG(m.w) : ''].filter(Boolean).join(' · ')} (${L('ptaki', 'птиц', 'birds')}: ${Math.max(m.nq, m.nw)})`; };
const rsAvgTog = (p, s) => { const n = rsAvg(p, s).n, on = n > 0 && rsAvgOn();
  return `<button type="button" class="chtog rsavt" role="switch" aria-checked="${on}" data-rs="avg" ${n ? '' : 'disabled'}><span>${L('Średnia gatunku', 'Среднее по виду', 'Species average')}<small>${n ? `${L('inne pisklęta w badaniach', 'другие птенцы в исследованиях', 'other chicks in studies')}: ${n}` : L('Pojawi się, gdy będzie badanie innego pisklęcia tego gatunku', 'Появится, когда будет исследование другого птенца этого вида', 'Available once another chick of this species has a study')}</small></span><i></i></button>`; };
function rsChart(p, s, mode, pick, still) {
  const days = rsDays(p), {W, H, t, b} = RSC, food = mode !== 'mass', mass = mode !== 'food', both = mode === 'both';
  const list = rsEntries(p), at0 = midnight(rsMs(p.day1)), xNo = ms => rsN0(p) + (ms - at0) / DAY; // fractional day
  const fs = list.filter(e => e.given != null), ws = list.filter(e => e.weight_g != null);
  const qv = both ? days.filter(d => d.q != null).map(d => d.q) : fs.map(e => Number(e.given)), wv = both ? days.filter(d => d.w != null).map(d => d.w) : ws.map(e => Number(e.weight_g));
  // planned food: a grey frame as high as the day's plan, for the days so far and two days ahead (owner, 26.12.2026)
  const tno = rsNoOf(p, Date.now()), PL = new Map(), first = days.length ? Math.min(rsN0(p), days[0].no) : rsN0(p), dl = days.length ? days[days.length - 1].no : first;
  if (both) for (let no = first; no <= Math.max(dl, s.status === 'done' ? dl : tno + 2); no++) { const x = rsPlan(p, no); if (x && x.q > 0) PL.set(no, x); }
  if (!PL.size && !(food && qv.length) && !(mass && wv.length)) return `<p class="empty">${L('Tu pojawi się wykres po pierwszym zapisie', 'График появится после первой записи', 'The chart appears after the first entry')}</p>`;
  const n0 = first, n1 = Math.max(dl, n0 + 4, ...PL.keys()), cnt = n1 - n0 + 1;
  const av = mode !== 'food' && rsAvgOf(p, s), A = av ? [...av.D].filter(([no]) => no >= n0 && no <= n1).sort((a, b) => a[0] - b[0]) : [], aq = both ? A.filter(x => x[1].q != null) : [], aw = A.filter(x => x[1].w != null);
  const showF = food && (qv.length || PL.size), showW = mass && wv.length, l = 40, r = both && showW ? 44 : 12, pw = W - l - r, slot = pw / cnt;
  const X = no => l + (no - n0) * slot, Y = (v, k) => t + (k.hi - v) / (k.hi - k.lo) * (H - t - b);
  const F = showF && rsScale(qv.concat([...PL.values()].map(x => x.q), aq.map(x => x[1].q)), true), M = showW && rsScale(wv.concat(aw.map(x => x[1].w)), false), left = F || M, grid = [];
  for (let i = 0; i <= 4; i++) {
    const v = left.lo + left.step * i, y = Y(v, left).toFixed(1);
    grid.push(`<line class="rsg" x1="${l}" x2="${W - r}" y1="${y}" y2="${y}"/><text class="${F ? 'rstf' : 'rstw'}" x="${l - 6}" y="${+y + 4}" text-anchor="end">${esc(rsNum(v, 2))}</text>`);
    if (F && M) grid.push(`<text class="rstw" x="${W - r + 6}" y="${+y + 4}">${esc(rsNum(M.lo + M.step * i, 2))}</text>`);
  }
  grid.push(`<text class="${F ? 'rstf' : 'rstw'}" x="${l - 6}" y="${H - b + 15}" text-anchor="end">${F ? esc(s.unit) : 'g'}</text>`); if (F && M) grid.push(`<text class="rstw" x="${W - r + 6}" y="${H - b + 15}">g</text>`);
  const every = [1, 2, 5, 10, 20, 50, 100].find(k => cnt / k <= 8) || 200, xl = [];
  for (let no = n0; no <= n1; no++) if ((no - n0) % every === 0) xl.push(`<text class="rstx" x="${(X(no) + slot / 2).toFixed(1)}" y="${H - b + 15}" text-anchor="middle">${no}</text>`);
  let bars = '', plan = '', line = '', dots = '';
  // a day's bar is built of its feedings, the first at the bottom: light, dark, light… (owner, 25.12.2026)
  if (F && both) { const bw = Math.min(26, slot * .74); bars = days.filter(d => d.q > 0).map(d => { let sum = 0; const x = (X(d.no) + (slot - bw) / 2).toFixed(1);
    return `<g class="rsday${d.no === tno && s.status !== 'done' ? ' part' : ''}">${d.list.filter(e => Number(e.given) > 0).map((e, i) => { const y0 = Y(sum, F), y1 = Y(sum += Number(e.given), F); return `<rect class="rsb ${i % 2 ? 'dk' : 'lt'}" x="${x}" y="${y1.toFixed(2)}" width="${bw.toFixed(1)}" height="${(y0 - y1).toFixed(2)}"/>`; }).join('')}</g>`; }).join(''); }
  if (F && PL.size) { const bw = Math.min(26, slot * .74) + 3; plan = [...PL].map(([no, d]) => { const x = X(no) + (slot - bw) / 2, y = Y(d.q, F); let sum = 0;
    return `<g class="rsplanf"><rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - b - y).toFixed(1)}"/>${bw >= 7 ? d.parts.slice(0, -1).map(q => { const v = Y(sum += q, F).toFixed(1); return `<line x1="${x.toFixed(1)}" x2="${(x + bw).toFixed(1)}" y1="${v}" y2="${v}"/>`; }).join('') : ''}</g>`; }).join(''); }
  if (F && !both) { const bw = Math.max(1.4, Math.min(9, slot / 12)); bars = fs.map(e => { const y = Y(Number(e.given), F); return `<rect class="rsb" x="${(X(xNo(rsT(e))) - bw / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0, H - b - y).toFixed(1)}"/>`; }).join(''); }
  if (M) {
    const pts = both ? days.filter(d => d.w != null).map(d => [X(d.no) + slot / 2, Y(d.w, M), d.c]) : ws.map(e => [X(xNo(rsT(e))), Y(Number(e.weight_g), M), rsConf(e)]);
    line = pts.length > 1 ? `<path class="rsl" d="${pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ')}"/>` : '';
    dots = pts.map(q => `<circle class="rsp c${q[2]}" cx="${q[0].toFixed(1)}" cy="${q[1].toFixed(1)}" r="${pts.length > 45 ? 1.8 : 3.2}"/>`).join('');
  }
  // average lines: dashed, with a light edge so they read over the bars
  const avl = (T, k, K, c) => { if (!K || !T.length) return ''; const q = T.map(([no, m]) => [X(no) + slot / 2, Y(m[k], K)]), d = q.length > 1 ? q.map((z, i) => `${i ? 'L' : 'M'}${z[0].toFixed(1)} ${z[1].toFixed(1)}`).join(' ') : `M${(q[0][0] - 4).toFixed(1)} ${q[0][1].toFixed(1)}h8`; return `<path class="rsavh" d="${d}"/><path class="rsav ${c}" d="${d}"/>`; };
  const avg = avl(aq, 'q', F, 'q') + avl(aw, 'w', M, 'w');
  const sel = pick != null && !still ? `<rect class="rssel" x="${X(pick).toFixed(1)}" y="${t - 6}" width="${slot.toFixed(1)}" height="${H - t - b + 6}"/>` : '';
  const hits = still ? '' : days.concat([...PL.keys()].filter(no => !days.some(d => d.no === no)).map(no => rsBlank(p, no))).map(d => `<rect class="rshit" data-rs="pick" data-v="${d.no}" x="${X(d.no).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}"><title>${esc(rsDayText(s, d, p))}</title></rect>`).join('');
  const name = {both: L('Karma na dobę i masa ciała', 'Корм за сутки и вес', 'Food per day and weight'), food: L('Podana karma', 'Поданный корм', 'Food given'), mass: L('Masa ciała', 'Масса тела', 'Weight')}[mode];
  return `<svg class="rssvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(name)}">${sel}${grid.join('')}${bars}${plan}${avg}${line}${dots}${xl.join('')}<text class="rstx rsax" x="${(l + (W - r)) / 2}" y="${H - 5}" text-anchor="middle">${L('dzień', 'день', 'day')}</text>${hits}</svg>`;
}
const rsDayText = (s, d, p) => [`${rsDayW()} ${d.no} (${fDate(rsMs(d.date))})`, d.n ? `${rsQ(s, d.q)}, ${d.n}×` : '', rsPlanTx(s, rsPlan(p, d.no)), d.w != null ? rsG(d.w) + (rsConfTx(d.c) ? ` (${rsConfTx(d.c)})` : '') : ''].filter(Boolean).join(' · ');
const rsRead = t => t.split(' · ').map(x => `<span class="rsnw">${esc(x)}</span>`).join(' · '); // a line breaks between the values, not inside one
const rsLegend = (s, mode, av) => `<div class="rsleg">${mode !== 'mass' ? `<span><i class="f${mode === 'both' ? ' two' : ''}"></i>${mode === 'both' ? L('karma na dobę (każda część = jedno karmienie)', 'корм за сутки (каждая часть — одно кормление)', 'food per day (each part is one feeding)') : L('każde karmienie', 'каждое кормление', 'every feeding')}, ${esc(s.unit)}</span>` : ''}${mode === 'both' && D.rsp && D.rsp.some(x => x.study_id === s.id && (x.amount ?? x.amounts) != null) ? `<span><i class="pl"></i>${L('plan', 'план', 'plan')}, ${esc(s.unit)}</span>` : ''}${mode !== 'food' ? `<span><i class="w"></i>${mode === 'both' ? L('masa na dzień', 'вес за день', 'weight of the day') : L('każde ważenie', 'каждое взвешивание', 'every weighing')}, g</span>` : ''}${mode !== 'food' && D.rse.some(e => e.study_id === s.id && e.weight_g != null && rsConf(e) < 3) ? [3, 2, 1].map(c => `<span><svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true"><circle class="rsp c${c}" cx="5.5" cy="5.5" r="3.8"/></svg>${c === 3 ? L('wiarygodność wysoka', 'достоверность высокая', 'reliability high') : RS_CONF[c].n().toLowerCase()}</span>`).join('') : ''}${av && av.n && mode === 'both' ? `<span><i class="aq"></i>${L('średnia: karma na dobę', 'среднее: корм за сутки', 'average: food per day')}</span>` : ''}${av && av.n && mode !== 'food' ? `<span><i class="aw"></i>${L('średnia: masa', 'среднее: вес', 'average: weight')}</span>` : ''}</div>`;

/* ---------- list ---------- */
function studiesScreen() {
  const row = s => { const P = rsParts(s.id), T = RS_TYPES[s.kind] || RS_TYPES.feeding;
    return `<button class="bl-who flat2" data-rs="open" data-v="${s.id}"><span class="bl-av g-obs">${ic(T.icon, 20)}</span><span><b>${esc(s.name)} ${deptBadge(s.department)}</b><small>${esc(T.n())}</small><small>${P.length ? esc(P.slice(0, 2).map(rsPName).join(', ')) + (P.length > 2 ? ` +${P.length - 2}` : '') : ''}</small></span><span class="sx">${ic('chev', 18)}</span></button>`; };
  const on = D.rs.filter(s => s.status !== 'done').reverse(), off = D.rs.filter(s => s.status === 'done').reverse();
  return `${head(L('Badania', 'Исследования', 'Research'))}<div class="scroll">
  ${canWrite() ? `<button class="bl-who newani" data-rs="new"><span class="bl-av">${ic('plus', 20, 2.4)}</span><span><b>${L('Nowe badanie', 'Новое исследование', 'New study')}</b><small>${L('karma, karmienia, masa, wykresy', 'корм, кормления, вес, графики', 'food, feedings, weight, charts')}</small></span></button>` : ''}
  ${on.length ? `<div class="sec"><span>${L('W toku', 'Идут', 'In progress')}</span><span>${on.length}</span></div><div class="stack">${on.map(row).join('')}</div>` : ''}
  ${off.length ? `<div class="sec"><span>${L('Zakończone', 'Завершённые', 'Finished')}</span><span>${off.length}</span></div><div class="stack">${off.map(row).join('')}</div>` : ''}
  ${D.rs.length ? '' : `<p class="empty">${L('Nie ma jeszcze badań', 'Исследований пока нет', 'No studies yet')}</p>`}</div>`;
}

/* ---------- card ---------- */
const rsCur = s => { const P = rsParts(s.id); return P.find(p => p.animal_id && p.animal_id === st.rsAni) || P[0]; };
const rsPhotos = f => phOf('study_food', f.id);
const rsEPhotos = e => phOf('study_entry', e.id);
const rsPic = (p, i) => { const u = urls.get(thumbOf(p.path)); return `<button class="rsph" data-rs="photo" data-v="${esc(p.path)}" aria-label="${L('Zdjęcie', 'Фото', 'Photo')} ${i + 1}">${u ? `<img src="${esc(u)}" alt="">` : ic('cam', 20)}</button>`; };
function rsFoodCard(s, f) {
  const ph = rsPhotos(f);
  return `<section class="rsfood"><div class="rsfh"><b>${esc(f.name)}</b>${rsMix(f) ? `<span class="rsmix">${esc(rsMix(f))}</span>` : ''}</div>${f.note ? `<p>${esc(f.note)}</p>` : ''}
  ${ph.length || canWrite() ? `<div class="rsphs">${ph.map(rsPic).join('')}${canWrite() ? `<label class="rsph add">${ic('cam', 20)}<span>${L('Zdjęcie', 'Фото', 'Photo')}</span><input type="file" accept="image/*" multiple hidden data-upload="study_food:${f.id}"></label>` : ''}</div>` : ''}</section>`;
}
// a section of the study card that folds (owner, 26.12.2026): plan, chart, notes, days, food; kept on the device, the same for every study
const rsShutKey = k => `v2rssec-${k}-${me || ''}`, rsShut = k => store.get(rsShutKey(k)) === '0';
const rsSec = (k, title, right, body) => {
  if (!isPC() && st.rsView === k) return `<div class="sec rssec"><span>${title}</span>${right}</div>${body}`;
  const on = !rsShut(k); return `<div class="sec rssec"><button class="rssech" data-rs="sec" data-v="${k}" aria-expanded="${on}"><i>${ic('chev', 16, 2.6)}</i><span>${title}</span></button>${right}</div>${on ? body : ''}`; };
const rsCount = n => n ? `<em class="wcsum">${n}</em>` : '';
// comments and photos of the entries, the newest first (owner, 26.12.2026)
const rsNoted = p => rsEntries(p).filter(e => (e.note || '').trim() || rsEPhotos(e).length).reverse();
const rsWhat = (s, e) => [e.given != null ? rsQ(s, Number(e.given)) : '', e.weight_g != null ? rsG(Number(e.weight_g)) : ''].filter(Boolean).join(' · ');
function rsNotes(s, p) {
  const all = rsNoted(p), w = canWrite(), shown = st.rsNt === p.id ? all : all.slice(0, 3); if (!all.length && !w) return '';
  return rsSec('notes', `${L('Komentarze i zdjęcia', 'Комментарии и фото', 'Comments and photos')}${all.length ? ' · ' + all.length : ''}`, w ? `<button class="secadd" data-rs="note" data-v="${p.id}">${ic('plus', 15)}${L('Dodaj', 'Добавить', 'Add')}</button>` : '', `${all.length ? `<div class="stack">${shown.map(e => `<article class="rsnote1"><header><b>${rsDayW()} ${rsNoOf(p, rsT(e))}</b><span>${fDate(rsT(e))}, ${esc(fTime(rsT(e)))}${rsWhat(s, e) ? ' · ' + esc(rsWhat(s, e)) : ''}<small>${esc(nameOf(e.created_by))}</small></span>${rsCanEdit(e) ? `<button data-rs="edit" data-v="${e.id}" aria-label="${L('Edytuj', 'Редактировать', 'Edit')}">${ic('pen', 16)}</button>` : ''}</header>${(e.note || '').trim() ? `<p>${esc(e.note)}</p>` : ''}${rsEPhotos(e).length ? `<div class="rsphs">${rsEPhotos(e).map(rsPic).join('')}</div>` : ''}</article>`).join('')}</div>${all.length > shown.length ? `<button class="bl-btn wide" data-rs="allnotes" data-v="${p.id}">${L('Pokaż wszystkie', 'Показать все', 'Show all')} (${all.length})</button>` : ''}` : `<p class="empty">${L('Brak komentarzy i zdjęć', 'Комментариев и фото пока нет', 'No comments or photos yet')}</p>`}`);
}
function rsPlotSection(s, p, days) {
  const mode = st.rsMode || 'both', tno = rsNoOf(p, Date.now());
  const last = days[days.length - 1], pl = rsPlan(p, tno), pick = days.find(d => d.no === st.rsPick) || (st.rsPick != null && mode === 'both' && rsPlan(p, st.rsPick) ? rsBlank(p, st.rsPick) : null) || last || (pl && mode === 'both' ? rsBlank(p, tno) : null);
  const seg = [['both', L('Razem', 'Вместе', 'Together')], ['food', L('Karma', 'Корм', 'Food')], ['mass', L('Masa', 'Вес', 'Weight')]].map(([k, l]) => `<button data-rs="mode" data-v="${k}" aria-pressed="${mode === k}">${l}</button>`).join('');
  return rsSec('chart', L('Wykresy', 'Графики', 'Charts'), '', `<section class="rsplot"><div class="bl-seg three">${seg}</div>${rsLegend(s, mode, rsAvgOf(p, s))}${rsChart(p, s, mode, pick && pick.no)}${pick ? `<p class="rsread">${rsRead(rsDayText(s, pick, p))}${mode !== 'food' && rsAvgTx(s, rsAvgOf(p, s), pick.no) ? `<small>${esc(rsAvgTx(s, rsAvgOf(p, s), pick.no))}</small>` : ''}</p>` : ''}${mode !== 'food' ? rsAvgTog(p, s) : ''}</section>`);
}
function rsDaysSection(s, p, days) {
  const foods = rsFoods(s.id), fn = id => foods.length > 1 ? (foods.find(f => f.id === id) || {}).name || '' : '';
  const rows = days.slice().reverse().map(d => { const op = st.rsOpen === p.id + d.no;
    return `<button class="rsrow" data-rs="day" data-v="${d.no}" aria-expanded="${op}"><span><b>${d.no}</b><small>${fDate(rsMs(d.date))}</small></span><span>${d.n ? `${esc(rsQ(s, d.q))}<small>${d.n}×</small>` : '—'}${(x => x ? `<small>${esc(rsPlanTx(s, x))}</small>` : '')(rsPlan(p, d.no))}</span><span>${esc(rsG(d.w))}${rsConfTx(d.c) ? `<small>${rsConfTx(d.c)}</small>` : ''}${d.dw != null ? `<small class="${d.dw > 0 ? 'up' : d.dw < 0 ? 'down' : ''}">${esc(rsD(d.dw))}</small>` : ''}</span>${ic('chev', 14, 2.6)}</button>`
      + (op ? `<div class="rsents">${d.list.map(e => `<button ${rsCanEdit(e) ? `data-rs="edit" data-v="${e.id}"` : 'disabled'}><time>${esc(fTime(rsT(e)))}</time><span>${e.given != null ? esc(rsQ(s, Number(e.given))) : ''}${fn(e.food_id) && e.given != null ? `<small>${esc(fn(e.food_id))}</small>` : ''}</span><span>${e.weight_g != null ? esc(rsG(Number(e.weight_g))) + (rsConfTx(rsConf(e)) ? `<small>${rsConfTx(rsConf(e))}</small>` : '') : ''}</span>${rsCanEdit(e) ? ic('pen', 14) : '<i></i>'}${(e.note || '').trim() || rsEPhotos(e).length ? `<small class="rsnt">${esc((e.note || '').trim())}${rsEPhotos(e).length ? ` <span>${ic('cam', 13)} ${rsEPhotos(e).length}</span>` : ''}</small>` : ''}</button>`).join('')}</div>` : ''); }).join('');
  return rsSec('days', L('Dzień po dniu', 'По дням', 'Day by day'), rsCount(days.length), `${rows ? `<section class="rstab"><div class="rsrow rshead"><span>${rsDayW()}</span><span>${L('Karma', 'Корм', 'Food')}</span><span>${L('Masa', 'Вес', 'Weight')}</span><i></i></div>${rows}</section>` : `<p class="empty">${L('Brak zapisów', 'Записей пока нет', 'No entries yet')}</p>`}`);
}
function rsFoodSection(s) {
  const F = rsFoods(s.id);
  return rsSec('food', L('Karma', 'Корм', 'Food'), `${canWrite() ? `<button class="secadd" data-rs="food" data-v="${s.id}">${ic('plus', 15)}${L('Dodaj', 'Добавить', 'Add')}</button>` : rsCount(F.length)}`, `<div class="stack">${F.map(f => rsFoodCard(s, f)).join('') || `<p class="empty">${L('Nie opisano karmy', 'Корм не описан', 'No food described')}</p>`}</div>`);
}
function rsAnimalPart(s, p) {
  const days = rsDays(p), w = canWrite() && s.status !== 'done', a = anById(p.animal_id);
  const tno = rsNoOf(p, Date.now()), td = days.find(d => d.no === tno), wd = days.filter(d => d.w != null), lw = rsEntries(p).filter(e => e.weight_g != null).pop(), gain = lw && wd.length ? Number(lw.weight_g) - wd[0].w : null;
  const last = days[days.length - 1], pl = rsPlan(p, tno);
  const facts = s.status === 'done'
    ? [[L('Dni', 'Дни', 'Days'), last ? `${days[0].no}–${last.no}` : '—'], [L('Ostatnia masa', 'Последний вес', 'Last weight'), lw ? rsG(lw.weight_g) : '—'], [L('Zmiana masy', 'Изменение веса', 'Weight change'), gain == null ? '—' : rsD(gain)], [L('Karmienia', 'Кормления', 'Feedings'), days.reduce((n, d) => n + d.n, 0)]]
    : [[L('Dziś', 'Сегодня', 'Today'), `${rsDayW().toLowerCase()} ${tno}`], [L('Zjedzone dziś', 'Съедено сегодня', 'Eaten today'), pl ? `${rsNum(td ? td.q || 0 : 0)}${pl.q == null ? '' : ' / ' + rsNum(pl.q)} ${s.unit} · ${td ? td.n : 0}/${pl.n}×` : td && td.n ? `${rsQ(s, td.q)} · ${td.n}×` : '—'], [L('Ostatnia masa', 'Последний вес', 'Last weight'), lw ? rsG(lw.weight_g) : '—'], [L('Od początku', 'С начала', 'Since the start'), gain == null ? '—' : rsD(gain)]];
  return `${a ? `<button class="bl-whochip rswho" data-ani="${a.id}"><span class="bl-av">${esc(anInit(a))}</span><span><b>${esc(anLine(a))}</b><small>${L('od dnia', 'с дня', 'from day')} ${rsN0(p)} · ${fDay(rsMs(p.day1))}</small></span><em>${ic('chev', 18)}</em></button>` : `<p class="note"><b>${esc(rsPName(p))}</b> · ${L('od dnia', 'с дня', 'from day')} ${rsN0(p)}, ${fDay(rsMs(p.day1))}</p>`}
  <dl class="bl-facts">${facts.map(([x, y]) => `<div><dt>${x}</dt><dd>${esc(y)}</dd></div>`).join('')}</dl>
  ${w ? `<button class="bl-btn addrec" data-rs="add" data-v="${s.id}">${ic('plus', 20, 2.6)}${L('Dodaj karmienie / masę', 'Добавить кормление / вес', 'Add feeding / weight')}</button>` : ''}
  ${typeof rspSection === 'function' ? rspSection(s, p) : ''}
  ${rsPlotSection(s,p,days)}
  ${rsNotes(s, p)}
  ${rsDaysSection(s,p,days)}`;
}
// Fixed mobile study menu. The full card is still available via the info button and on desktop.
Object.assign(BirdLog.icons, {
  rsInfo: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.3"/>',
  rsFeed: '<path d="M2 12h19a9.6 9.6 0 0 1-19 0ZM5 12a3 3 0 0 1 3-3 3 3 0 0 1 6 0q3 0 3 3m2-10v6m-3-3h6"/>',
  rsGraph: '<path d="M3 3v18h18M6 15l5-6 5 3 5-8"/><circle cx="11" cy="9" r="1.2"/><circle cx="16" cy="12" r="1.2"/><circle cx="21" cy="4" r="1.2"/>',
  rsPlan: '<path d="M10 20H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2v4M3 9h17M8 2v4m7-4v4M7 13h1m-1 3h1"/><circle cx="17" cy="17" r="5"/><path d="M17 14.5V17h2"/>',
  rsChats: '<path d="M6 4h6a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4H9l-4 3v-3a4 4 0 0 1-3-4V8a4 4 0 0 1 4-4Zm10 5h2a4 4 0 0 1 4 4v2q0 3-3 4v3l-4-3h-3q-3 0-4-3"/>',
  rsDays: '<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2v4m8-4v4M8 10h8m-8 4h8m-8 4h4"/>',
  rsFood: '<path d="M3 21 17 7M7 17Q1 17 3 10q5 1 4 7Zm4-4Q5 13 7 6q5 1 4 7Zm4-4q-1-6 6-7 0 7-6 7Zm-4 4q6-2 7 4-6 2-7-4Zm-4 4q6-2 7 4-6 2-7-4Z"/>',
  rsScale: '<path d="M3 3h18q-1 6-9 6T3 3Zm9 6v2m-5 0h10q2 0 3 9l-1 1H5l-1-1q1-9 3-9Z"/><path d="m12 17 3-3"/><circle cx="12" cy="17" r="1"/>',
  rsCopy: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M5 16q-3 0-3-3V5q0-3 3-3h8q3 0 3 3m-5 10h7m-3-3 3 3-3 3"/>',
  rsPortion: '<path d="M3 7h18Q19 13 12 13T3 7Zm3 0q1-4 4-3 3-4 6 0 3 0 3 3M7 14h10l3 7H4Z"/><circle cx="12" cy="17.5" r="1.3"/>'
});
const rsPlanTitle = () => L('Plan karmienia', 'План кормлений', 'Feeding plan');
function rsTile(action, icon, color, label, next = false) {
  return `<button class="rs-tile" ${action} style="--disc:${color}"><span>${ic(icon, 44, 1.9)}</span><b>${label}</b>${next ? ic('chev', 17, 3) : ''}</button>`;
}
function rsMenu(s, p, a, plan) {
  const write = canWrite() && s.status !== 'done', page = k => `data-rs="page" data-v="${k}"`;
  const planColor = '#bd5d18';
  if (plan) {
    const canCopy = write && rspSources(s,p).some(x => x.day_from <= ymd(Date.now()));
    return [
      rsTile(page('plan'), 'rsPlan', planColor, L('Harmonogram', 'Расписание', 'Schedule')),
      write && rsTile('data-rsp="change"', 'pen', '#2668a6', L('Zmień plan', 'Изменить план', 'Edit plan')),
      write && rsTile('data-rsp="tomorrow"' + (canCopy ? '' : ' disabled'), 'rsCopy', '#20796f', L('Kopiuj na jutro', 'Скопировать на завтра', 'Copy to tomorrow')),
      write && rsTile('data-rsp="portion"', 'rsPortion', '#783889', L('Ilość karmy', 'Количество корма', 'Food amount'))
    ].filter(Boolean).join('');
  }
  return [
    write && rsTile(`data-rs="add" data-v="${s.id}"`, 'rsFeed', '#206b42', L('Dodaj karmienie', 'Добавить кормление', 'Add feeding')),
    rsTile(page('chart'), 'rsGraph', '#2668a6', L('Wykresy', 'Графики', 'Charts')),
    rsTile(page(write ? 'planmenu' : 'plan'), 'rsPlan', planColor, rsPlanTitle(), write),
    rsTile(page('notes'), 'rsChats', '#793d88', L('Komentarze', 'Комментарии', 'Comments')),
    rsTile(page('days'), 'rsDays', '#227970', L('Dzień po dniu', 'По дням', 'Day by day')),
    rsTile(page('food'), 'rsFood', '#a4740a', L('Karma', 'Корм', 'Food')),
    write && rsTile('data-rs="weigh"', 'rsScale', '#af3257', L('Ważenie', 'Взвешивание', 'Weighing')),
    a && rsTile(`data-ani="${a.id}"`, 'bird', '#517d19', L('Karta ptaka', 'Карточка птицы', 'Bird card'))
  ].filter(Boolean).join('');
}
function rsMobileCard(s, p, parts) {
  const view = st.rsView, plan = view === 'planmenu', a = anById(p.animal_id);
  const study = L('Do badania', 'К исследованию', 'Back to study'), info = L('Szczegóły badania', 'Об исследовании', 'Study details');
  const label = !view ? L('Badania', 'Исследования', 'Research') : ['change','portion','tomorrow'].includes(view) ? rsPlanTitle() : study;
  const actions = (!view || plan ? `<button class="bl-x" data-rs="page" data-v="plan" aria-label="${L('Harmonogram i przypomnienia', 'Расписание и напоминания', 'Schedule and reminders')}">${ic('bell', 21)}</button>` : '') +
    `<button class="bl-x" data-rs="page" data-v="overview" aria-label="${info}">${ic('rsInfo', 23)}</button>` +
    (canWrite() ? `<button class="bl-x" data-rs="form" data-v="${s.id}" aria-label="${L('Edytuj', 'Редактировать', 'Edit')}">${ic('pen', 21)}</button>` : '');
  const who = parts.length > 1 ? `<select class="rs-part" aria-label="${L('Uczestnik', 'Участник', 'Participant')}">${parts.map(x => `<option value="${x.id}" ${x === p ? 'selected' : ''}>${esc(rsPName(x))}</option>`).join('')}</select>`
    : `<button class="rs-animal" ${a ? `data-ani="${a.id}"` : 'disabled'}><span class="bl-av">${a ? esc(anInit(a)) : ic('bird')}</span><b>${esc(rsPName(p))}</b></button>`;
  const header = topbar(label, actions) + `<div class="rs-ident"><h1 title="${esc(s.name)}">${plan ? rsPlanTitle() : esc(s.name)}</h1>${who}</div>`;
  if (!view || plan) return `<div class="cardscr rs-mobile">${header}<div class="rs-deck"><div class="rs-tiles">${rsMenu(s,p,a,plan)}</div>
    ${plan ? `<button class="rs-return" data-back="1">${ic('back', 26, 2.6)}${L('Do menu badania', 'К меню исследования', 'Back to study menu')}</button>` : ''}</div></div>`;
  let body;
  switch (view) {
    case 'food': body = rsFoodSection(s); break;
    case 'notes': body = rsNotes(s,p); break;
    case 'chart': body = rsPlotSection(s,p,rsDays(p)); break;
    case 'days': body = rsDaysSection(s,p,rsDays(p)); break;
    case 'plan': body = rspSection(s,p); break;
    default: body = rspChoose(s,p,view);
  }
  return `<div class="cardscr rscs g-obs rs-detail">${header}<div class="scroll">${body || `<p class="empty">${L('Brak wpisów', 'Нет записей', 'No entries')}</p>`}</div></div>`;
}

function rsCard() {
  const s = rsBy(st.rsId), title = L('Badania', 'Исследования', 'Research'); if (!s) return `<div class="cardscr">${topbar(title)}<div class="scroll"><p class="empty">${L('Badanie usunięte', 'Исследование удалено', 'Study deleted')}</p></div></div>`;
  const T = RS_TYPES[s.kind] || RS_TYPES.feeding, P = rsParts(s.id), p = rsCur(s), done = s.status === 'done';
  if (p && !isPC() && st.rsView !== 'overview') return rsMobileCard(s, p, P);
  return `<div class="cardscr rscs g-obs">${topbar(!isPC() && st.rsView === 'overview' ? L('Do badania', 'К исследованию', 'Back to study') : title, `<button class="bl-x" data-rs="pdf" aria-label="${L('Raport PDF', 'PDF-отчёт', 'PDF report')}">${ic('pdf', 18)}</button>${canWrite() ? `<button class="bl-x" data-rs="form" data-v="${s.id}" aria-label="${L('Edytuj', 'Редактировать', 'Edit')}">${ic('pen', 18)}</button>` : ''}`)}
  <div class="scroll"><div class="ahero"><span class="bl-av big g-obs">${ic(T.icon, 32)}</span><div><h1>${esc(s.name)}</h1><p class="sfx">${esc(T.n())} ${deptBadge(s.department)}</p><p class="lat">${done ? L('zakończone', 'завершено', 'finished') + (s.ended ? ' ' + fDay(rsMs(s.ended)) : '') : L('w toku', 'идёт', 'in progress')}</p></div></div>
  ${s.note ? `<div class="note rsnote">${esc(s.note)}</div>` : ''}
  ${P.length > 1 ? `<div class="sec"><span>${L('Uczestnicy', 'Участники', 'Participants')}</span><span>${P.length}</span></div><div class="bl-chips rschips">${P.map(x => { const a = anById(x.animal_id), n = a ? suffix(a) || anTitle(a) : x.animal_name; return `<button class="bl-chip phrase" data-rs="who" data-v="${x.animal_id || ''}" aria-pressed="${x === p}">${esc(n)}</button>`; }).join('')}</div>` : ''}
  ${p ? rsAnimalPart(s, p) : `<p class="empty">${L('Brak zwierząt w badaniu', 'В исследовании нет животных', 'No animals in the study')}</p>`}
  ${rsFoodSection(s)}
  ${canWrite() ? `<button class="bl-btn wide rsend" data-rs="end">${done ? L('Wznów badanie', 'Возобновить исследование', 'Resume the study') : L('Zakończ badanie', 'Завершить исследование', 'Finish the study')}</button>` : ''}</div></div>`;
}

/* ---------- the animal card: only if it takes part ---------- */
const rsFoldKey = () => 'v2rsfold-' + (me || ''), rsFoldOpen = () => store.get(rsFoldKey()) !== '0';
function rsBlock(a) {
  const L0 = rsOfAnimal(a); if (!L0.length) return '';
  const open = rsFoldOpen();
  return `<div class="sec secfold wcsec" data-rs="fold" role="button" tabindex="0" aria-expanded="${open}"><span class="fchev">${ic('chev', 16, 2.6)}</span><span>${L('Badania', 'Исследования', 'Research')}</span><span class="wcsum">${L0.length}</span></div>`
    + (open ? L0.map(({p, s}) => { const on = s.status !== 'done', T = RS_TYPES[s.kind] || RS_TYPES.feeding, days = rsDays(p), last = days[days.length - 1];
      return `<section class="wcbox rsbox"><button class="rsboxh" data-rs="openA" data-v="${s.id}|${a.id}"><span class="bl-av g-obs">${ic(T.icon, 18)}</span><span><b>${esc(s.name)}</b><small>${on ? L('Bierze udział w badaniu', 'Участвует в исследовании', 'Takes part in the study') : L('Udział w badaniu zakończony', 'Участвовал в исследовании', 'Took part in the study')} · ${esc(T.n())}</small></span>${ic('chev', 16, 2.4)}</button>
      ${days.length ? rsLegend(s, 'both', rsAvgOf(p, s)) + rsChart(p, s, 'both', null, true) + `<p class="rsread">${rsRead(rsDayText(s, last, p))}</p>` : ''}
      <div class="rsacts">${on && canWrite() && a.status !== 'out' ? `<button class="bl-btn" data-rs="addA" data-v="${s.id}|${p.id}">${ic('plus', 17)}${L('Karmienie / masa', 'Кормление / вес', 'Feeding / weight')}</button>` : ''}<button class="bl-btn" data-rs="openA" data-v="${s.id}|${a.id}">${L('Otwórz badanie', 'Открыть исследование', 'Open the study')}</button></div></section>`; }).join('') : '');
}
const _photoBlockRs = photoBlock;
photoBlock = function (kind, id) { const h = _photoBlockRs.apply(this, arguments), a = kind === 'an' && rsOn && anById(id); return a ? rsBlock(a) + h : h; };

/* ---------- form: the study ---------- */
const rsNewFood = () => ({id: uuid(), isNew: 1, name: '', dry: '', water: '', note: '', files: []});
function rsOpenForm(id, addFood) {
  const s = id && rsBy(id), t = v => v == null ? '' : String(v).replace('.', lang === 'en' ? '.' : ',');
  st.rsf = s ? {id, kind: s.kind, name: s.name, note: s.note || '', unit: s.unit, department: s.department, q: '', drop: [], ani: rsParts(id).map(p => ({id: p.id, animal: p.animal_id, name: p.animal_name, day1: p.day1, no: String(p.day1_no)})),
    foods: rsFoods(id).map(f => ({id: f.id, name: f.name, dry: t(f.dry_g), water: t(f.water_ml), note: f.note || '', files: []}))}
    : {kind: 'feeding', name: '', note: '', unit: 'ml', q: '', drop: [], ani: [], foods: [rsNewFood()]};
  if (addFood) st.rsf.foods.push(rsNewFood());
  st.rsf.was = rsStamp(st.rsf);
}
const rsStamp = f => JSON.stringify([f.kind, f.name, f.note, f.unit, f.ani, f.foods.map(x => [x.id, x.name, x.dry, x.water, x.note, x.files.length]), f.drop]);
const rsOne = f => !!(RS_TYPES[f.kind] || {}).one;
// nothing typed: the youngest animals with a known birth date (chicks first)
const rsYoung = f => anActive().filter(a => !a.grp && a.born && Date.now() - rsMs(String(a.born).slice(0, 10)) < 120 * DAY && !f.ani.some(x => x.animal === a.id)).sort((a, b) => (a.born < b.born ? 1 : -1)).slice(0, 4);
const rsHit = f => { const q = key(f.q); if (!q && rsOne(f)) return rsYoung(f); return q ? anActive().filter(a => !f.ani.some(x => x.animal === a.id) && (!f.department || a.department === f.department) && anHay(a).includes(q)).slice(0, 6) : []; };
function rsFormSheet() {
  const f = st.rsf; if (!f) return '';
  const inp = (id, k, v, ph, x = '') => `<input class="inp" id="${id}" data-rsin="${k}" value="${esc(v)}" placeholder="${esc(ph || '')}" autocomplete="off" ${x}>`;
  const types = Object.entries(RS_TYPES).map(([k, t]) => `<button class="bl-chip" data-rs="kind" data-v="${k}" aria-pressed="${f.kind === k}">${ic(t.icon, 16)}${t.n()}</button>`).join('');
  const ani = f.ani.map((x, i) => { const a = anById(x.animal), life = rsLife(x.animal, x.day1);
    return `<div class="rsani"><div class="rsfh"><b>${esc(a ? anLine(a) : x.name || '—')}</b><button class="bl-x sm" data-rs="anidel" data-v="${i}" aria-label="${L('Usuń z badania', 'Убрать из исследования', 'Remove from the study')}">${ic('x', 14, 2.6)}</button></div>
    <div class="frow"><label class="bl-field"><span>${L('Pierwszy dzień', 'Первый день', 'First day')}</span><input class="inp" type="date" id="rsad${i}" data-rsin="ani.${i}.day1" value="${esc(x.day1)}" max="${ymd(Date.now())}"></label>${life == null ? `<label class="bl-field"><span>${L('To dzień nr', 'Это день №', 'It is day no.')}</span>${inp('rsan' + i, `ani.${i}.no`, x.no, '1', 'inputmode="numeric"')}</label>` : `<div class="bl-field"><span>${L('To dzień', 'Это день', 'It is day')}</span><b class="rslife">${life}</b></div>`}</div>
    ${life != null ? `<p class="tip">${L('Liczone od wyklucia', 'Считается от вылупления', 'Counted from hatching')}: ${fDay(rsMs(rsBorn(x.animal)))} = ${L('dzień', 'день', 'day')} 1</p>` : `<p class="tip">${L('Data wyklucia w karcie zwierzęcia policzy dni sama', 'Если указать дату вылупления в карточке животного, дни посчитаются сами', 'With the hatching date on the animal card the days are counted automatically')}</p>`}</div>`; }).join('');
  const hits = rsHit(f), foods = f.foods.map((x, i) => { const ph = x.isNew ? [] : phOf('study_food', x.id);
    return `<div class="rsani"><div class="rsfh"><b>${L('Karma', 'Корм', 'Food')}${f.foods.length > 1 ? ' ' + (i + 1) : ''}</b>${f.foods.length > 1 ? `<button class="bl-x sm" data-rs="fooddel" data-v="${i}" aria-label="${L('Usuń karmę', 'Убрать корм', 'Remove food')}">${ic('x', 14, 2.6)}</button>` : ''}</div>
    ${fld(L('Nazwa', 'Название', 'Name'), inp('rsfn' + i, `foods.${i}.name`, x.name, L('czym karmimy', 'чем кормим', 'what we feed')))}
    <div class="bl-field"><span>${L('Stężenie', 'Концентрация', 'Concentration')}</span><div class="rsmixin">${inp('rsfg' + i, `foods.${i}.dry`, x.dry, '0', 'inputmode="decimal" aria-label="g"')}<em>${L('g na', 'г на', 'g per')}</em>${inp('rsfw' + i, `foods.${i}.water`, x.water, '0', 'inputmode="decimal" aria-label="ml"')}<em>${L('ml wody', 'мл воды', 'ml of water')}</em></div></div>
    ${fld(L('Opis', 'Описание', 'Description'), `<div class="bl-text"><textarea id="rsfo${i}" data-rsin="foods.${i}.note" rows="2" placeholder="${L('skład, temperatura, jak przygotować', 'состав, температура, как готовить', 'ingredients, temperature, preparation')}">${esc(x.note)}</textarea></div>`)}
    <div class="rsphs">${ph.map(p => `<span class="rsph"><img src="${esc(urls.get(thumbOf(p.path)) || '')}" alt="">${isAdmin() || p.created_by === me ? `<button data-rs="phdel" data-v="${p.id}" aria-label="${L('Usuń zdjęcie', 'Удалить фото', 'Delete photo')}">${ic('x', 12, 3)}</button>` : ''}</span>`).join('')}${x.files.map((q, j) => `<span class="rsph"><img src="${q.url}" alt=""><button data-rs="fdel" data-v="${i}.${j}" aria-label="${L('Usuń zdjęcie', 'Удалить фото', 'Delete photo')}">${ic('x', 12, 3)}</button></span>`).join('')}<label class="rsph add">${ic('cam', 20)}<span>${L('Zdjęcie', 'Фото', 'Photo')}</span><input type="file" accept="image/*" multiple hidden data-rsfile="${i}"></label></div></div>`; }).join('');
  return `<div class="scrim" data-rs="close"></div><div class="bl-sheet full g-obs rssheet" role="dialog"><div class="grip"></div><div class="head"><h3>${ic('flask', 20)}${f.id ? L('Edycja badania', 'Правка исследования', 'Edit study') : L('Nowe badanie', 'Новое исследование', 'New study')}</h3><button class="bl-x" data-rs="close" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 18)}</button></div><div class="shbody"><div class="formbody" data-noframe>
  <section class="arrcard">${f.id ? '' : fld(L('Rodzaj badania', 'Тип исследования', 'Type of study'), `<div class="bl-chips">${types}</div><p class="tip">${RS_TYPES[f.kind].d()}</p>`)}${fld(L('Nazwa', 'Название', 'Name'), inp('rsname', 'name', f.name, ''))}${fld(L('Opis / cel', 'Описание / цель', 'Description / aim'), `<div class="bl-text"><textarea id="rsnote" data-rsin="note" rows="2">${esc(f.note)}</textarea></div>`)}</section>
  <section class="arrcard"><div class="sub2">${rsOne(f) ? L('Pisklę', 'Птенец', 'Chick') : L('Zwierzęta', 'Животные', 'Animals')}</div>${ani}${rsOne(f) && f.ani.length ? '' : `<label class="bl-search">${ic('search', 18)}<input id="rsq" type="search" data-rsin="q" value="${esc(f.q)}" placeholder="${rsOne(f) ? L('Znajdź pisklę: gatunek, obrączka, nr…', 'Найти птенца: вид, кольцо, №…', 'Find the chick: species, ring, no.…') : L('Dodaj zwierzę: gatunek, obrączka, nr…', 'Добавить животное: вид, кольцо, №…', 'Add an animal: species, ring, no.…')}" autocomplete="off"></label>
  ${hits.map(a => `<button class="bl-who flat2" data-rs="aniadd" data-v="${a.id}"><span class="bl-av">${esc(anInit(a))}</span><span><b>${esc(anTitle(a))}</b><small>${esc(suffix(a) || a.name)}</small></span><span class="sx">${ic('plus', 18)}</span></button>`).join('')}${f.q && !hits.length ? `<p class="tip">${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p>` : ''}`}</section>
  <section class="arrcard"><div class="bl-row rsunit"><b>${L('Porcje w', 'Порции в', 'Portions in')}</b><div class="seg2">${['ml', 'g'].map(u => `<button data-rs="unit" data-v="${u}" aria-pressed="${f.unit === u}">${u}</button>`).join('')}</div></div>${foods}<button class="wg-more" data-rs="foodadd">${ic('plus', 16)}${L('Dodaj kolejną karmę', 'Добавить ещё корм', 'Add another food')}</button></section>
  ${f.err ? `<p class="err" id="ferr" role="alert">${esc(f.err)}</p>` : ''}</div>
  <button class="bl-btn solid save wide" data-rs="save" ${f.busy ? 'disabled' : ''}>${f.busy ? L('Zapisuję…', 'Сохраняю…', 'Saving…') : L('Zapisz', 'Сохранить', 'Save')}</button>
  ${f.id && (isAdmin() || (rsBy(f.id) || {}).created_by === me) ? `<button class="bl-btn wide danger" data-rs="delete">${L('Usuń badanie', 'Удалить исследование', 'Delete the study')}</button>` : ''}</div></div>`;
}
// the time is typed as digits (730 → 07:30, 7 → 07:00): the same 24-hour field on every device; '' if it is not a time
function rsTime(v) {
  const t = String(v || '').trim(), m = /^(\d{1,2})[:.,\s](\d{1,2})$/.exec(t) || /^(\d{1,2})(\d{2})$/.exec(t) || /^(\d{1,2})()$/.exec(t);
  if (!m || +m[1] > 23 || +(m[2] || 0) > 59) return ''; return m[1].padStart(2, '0') + ':' + (m[2] || '0').padStart(2, '0');
}
const rsVal = v => { const t = String(v ?? '').trim().replace(',', '.'); return !t ? null : /^\d*\.?\d+$/.test(t) || /^\d+\.$/.test(t) ? Number(t) : NaN; };
const rsPut = (k, row) => { const l = D[k], i = l.findIndex(x => x.id === row.id); if (i >= 0) l[i] = row; else l.push(row); return row; };
const rsDbErr = x => x && x.code === '23503' ? L('Nie można usunąć: są już zapisy', 'Нельзя удалить: уже есть записи', 'Cannot remove: there are entries already') : errText(x);
async function rsSaveForm() {
  const f = st.rsf; if (!f || f.busy || !canWrite()) return;
  const bad = m => { f.err = m; render(); }, today = ymd(Date.now());
  if (!f.name.trim()) return bad(L('Podaj nazwę badania', 'Укажи название исследования', 'Enter the name of the study'));
  if (!f.ani.length) return bad(rsOne(f) ? L('Wybierz pisklę', 'Выбери птенца', 'Choose the chick') : L('Dodaj zwierzę', 'Добавь животное', 'Add an animal'));
  const deps = new Set(f.ani.map(x => (anById(x.animal) || {}).department).filter(Boolean)); if (deps.size > 1) return bad(L('Zwierzęta muszą być z jednego działu', 'Животные должны быть из одного отдела', 'The animals must be of one department'));
  for (const x of f.ani) {
    const life = rsLife(x.animal, x.day1); if (life != null) x.no = String(life);
    const n = rsVal(x.no), who = anById(x.animal) ? anLine(anById(x.animal)) : x.name;
    if (!x.day1 || x.day1 > today) return bad(who + ' · ' + L('sprawdź pierwszy dzień', 'проверь первый день', 'check the first day'));
    if (!Number.isInteger(n) || n < 0 || n > 9999) return bad(who + ' · ' + L('sprawdź numer dnia', 'проверь номер дня', 'check the day number'));
    if (x.id && D.rse.some(e => e.participant_id === x.id && ymd(rsT(e)) < x.day1)) return bad(who + ' · ' + L('są zapisy sprzed pierwszego dnia', 'есть записи раньше первого дня', 'there are entries before the first day'));
  }
  const used = f.foods.filter(x => x.name.trim() || x.dry || x.water || x.note.trim() || x.files.length || !x.isNew);
  for (const x of used) { const a = rsVal(x.dry), b = rsVal(x.water);
    if (!x.name.trim()) return bad(L('Podaj nazwę karmy', 'Укажи название корма', 'Enter the name of the food'));
    if (Number.isNaN(a) || Number.isNaN(b) || a > 100000 || b > 100000) return bad(x.name + ' · ' + L('sprawdź stężenie', 'проверь концентрацию', 'check the concentration')); }
  f.busy = 1; f.err = ''; render(); let photoFail = false;
  try {
    const isNew = !f.saved && !f.id, id = f.id || f.saved || uuid(), row = {name: f.name.trim(), note: f.note.trim(), unit: f.unit};
    const s = rsPut('rs', isNew ? must(await sb.from('studies').insert({id, kind: f.kind, status: 'active', department: writeDepartment([...deps][0], f), created_by: me, ...row}).select().single()) : must(await sb.from('studies').update(row).eq('id', id).select().single()));
    f.saved = id; // a second try after an error goes on with the same study
    const own = {study_id: id, department: s.department, created_by: me};
    for (const x of f.ani) { const v = {day1: x.day1, day1_no: rsVal(x.no)};
      const have = x.id && rsPart(x.id); if (!x.id) x.id = uuid();
      rsPut('rsa', have ? must(await sb.from('study_animals').update(v).eq('id', x.id).select().single()) : must(await sb.from('study_animals').insert({id: x.id, animal_id: x.animal, animal_name: anLine(anById(x.animal)), ...own, ...v}).select().single())); }
    for (const [i, x] of used.entries()) { const v = {name: x.name.trim(), dry_g: rsVal(x.dry), water_ml: rsVal(x.water), note: x.note.trim(), sort: i};
      rsPut('rsf', x.isNew ? must(await sb.from('study_foods').insert({id: x.id, ...own, ...v}).select().single()) : must(await sb.from('study_foods').update(v).eq('id', x.id).select().single())); x.isNew = 0;
      while (x.files.length) { try { await uploadPhoto(x.files[0].file, 'study_food', x.id); } catch (e) { console.warn('study photo', e && (e.message || e)); photoFail = true; } URL.revokeObjectURL(x.files.shift().url); } }
    for (const [t, k, rid] of f.drop) { must(await sb.from(t).delete().eq('id', rid)); D[k] = D[k].filter(y => y.id !== rid); if (k === 'rsf') { D.ph = D.ph.filter(y => y.owner_id !== rid); D.rsp.forEach(y => { if (y.food_id === rid) y.food_id = null; }); } else D.rsp = D.rsp.filter(y => y.participant_id !== rid); }
    st.rsf = null; toast(L('Zapisano', 'Сохранено', 'Saved') + (photoFail ? L('. Nie wszystkie zdjęcia dodano.', '. Не все фото загрузились.', '. Some photos failed to upload.') : ''));
    if (st.rsId === id && st.scr === 'rscard') render(); else { st.rsAni = null; go({scr: 'rscard', rsId: id}); }
  } catch (x) { f.busy = 0; f.err = rsDbErr(x); render(); }
}

/* ---------- form: feedings and weights, several rows for every animal ---------- */
const rsRow = (date, time = '') => ({date, time, given: '', weight: '', conf: 3, note: '', files: [], open: 0});
const rsEStamp = f => JSON.stringify([f.food, f.rows], (k, v) => k === 'open' ? undefined : k === 'files' ? v.length : v);
const rsNow = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
// slot — a feeding from the schedule (studyplan.js rspToday): its animals, portions and food are filled in, the time is now
// noteOnly — a comment or photos without a feeding
function rsOpenEntry(sid, partId, entry, slot, noteOnly) {
  const P = slot ? slot.list.map(x => x.p) : entry ? [rsPart(entry.participant_id)] : partId ? [rsPart(partId)] : rsParts(sid).filter(p => !p.animal_id || (anById(p.animal_id) || {}).status !== 'out'), F = rsFoods(sid);
  const lastFood = D.rse.filter(e => e.study_id === sid && e.food_id).sort((a, b) => rsT(a) - rsT(b)).pop(), t = v => v == null ? '' : String(v).replace('.', lang === 'en' ? '.' : ',');
  const fromSlot = slot && (slot.list.find(x => x.o.food) || {o: {}}).o.food, sl = p => { const x = slot && slot.list.find(y => y.p === p); return x ? {...rsRow(ymd(Date.now()), rsNow()), given: t(x.o.amount), slot: ymd(slot.at) + ' ' + slot.t} : null; };
  st.rse = {sid, slot: slot ? slot.t : '', edit: entry ? entry.id : null, food: entry ? entry.food_id : fromSlot ? fromSlot : lastFood ? lastFood.food_id : (F[0] || {}).id || null, rows: Object.fromEntries(P.map(p => [p.id, [entry ? {date: ymd(rsT(entry)), time: localDT(rsT(entry)).slice(11, 16), given: t(entry.given), weight: t(entry.weight_g), conf: rsConf(entry), slot: entry.slot, note: entry.note || '', files: [], open: (entry.note || '').trim() || rsEPhotos(entry).length ? 1 : 0} : sl(p) || rsRow(ymd(Date.now()), rsNow())]]))};
  st.rse.nt = noteOnly || (entry && entry.given == null && entry.weight_g == null) ? 1 : 0; if (st.rse.nt) Object.values(st.rse.rows).forEach(l => l.forEach(d => { d.open = 1; }));
  st.rse.was = rsEStamp(st.rse);
}
// a comment and photos of one row: folded until needed
function rsNoteEdit(f, d, pid, i) {
  const k = pid + '|' + i, have = f.edit ? phOf('study_entry', f.edit) : [], del = L('Usuń zdjęcie', 'Удалить фото', 'Delete photo');
  if (!d.open) return `<button class="rsntb" data-rs="ntopen" data-v="${k}">${ic('cam', 16)}${L('Komentarz / zdjęcie', 'Комментарий / фото', 'Comment / photo')}</button>`;
  return `<div class="rsntf"><textarea class="inp" rows="2" maxlength="2000" id="rsn${pid}${i}" data-rsc="note" data-owner="${pid}" data-index="${i}" placeholder="${L('Komentarz', 'Комментарий', 'Comment')}" aria-label="${L('Komentarz', 'Комментарий', 'Comment')}">${esc(d.note)}</textarea><div class="rsphs">${have.map(p => `<span class="rsph"><img src="${esc(urls.get(thumbOf(p.path)) || '')}" alt="">${isAdmin() || p.created_by === me ? `<button data-rs="ephdel" data-v="${p.id}" aria-label="${del}">${ic('x', 12, 3)}</button>` : ''}</span>`).join('')}${d.files.map((q, j) => `<span class="rsph"><img src="${q.url}" alt=""><button data-rs="efdel" data-v="${k}|${j}" aria-label="${del}">${ic('x', 12, 3)}</button></span>`).join('')}<label class="rsph add">${ic('cam', 20)}<span>${L('Zdjęcie', 'Фото', 'Photo')}</span><input type="file" accept="image/*" multiple hidden data-rsefile="${k}"></label></div></div>`;
}
function rsEntrySheet() {
  const f = st.rse, s = f && rsBy(f.sid); if (!s) return '';
  const F = rsFoods(s.id), cur = F.find(x => x.id === f.food), T = [L('Data', 'Дата', 'Date'), L('Godzina', 'Время', 'Time'), `${L('Karma', 'Корм', 'Food')} (${s.unit})`, `${L('Masa', 'Вес', 'Weight')} (g)`];
  // one animal at first (the one that is open); the others of the study are added with a tap (owner, 25.12.2026)
  if (f.weigh) T.splice(2, 1);
  const all = f.edit ? [] : rsParts(s.id).filter(p => f.rows[p.id] || !p.animal_id || (anById(p.animal_id) || {}).status !== 'out');
  const who = all.length > 1 ? `<section class="arrcard">${fld(f.weigh ? L('Kogo ważymy', 'Кого взвешиваем', 'Whom to weigh') : L('Kogo karmimy', 'Кого кормим', 'Whom to feed'), `<div class="bl-chips rschips">${all.map(p => `<button class="bl-chip phrase" data-rs="epart" data-v="${p.id}" aria-pressed="${!!f.rows[p.id]}">${esc(rsPName(p))}</button>`).join('')}</div>`)}</section>` : '';
  const blocks = Object.entries(f.rows).map(([pid, rows]) => { const p = rsPart(pid); if (!p) return '';
    return `<section class="wg-block rsblock"><b>${esc(rsPName(p))}</b><div class="rsline wg-label${f.nt ? ' nt' : f.weigh ? ' rs-mass' : ''}">${T.slice(0, f.nt ? 2 : 4).map(x => `<span>${x}</span>`).join('')}<i></i></div>${rows.map((d, i) => { const k = `data-owner="${pid}" data-index="${i}"`, lab = esc(rsPName(p) + ' · ' + (i + 1)), no = rsNoOf(p, rsMs(d.date));
      return `<div class="rsline${f.nt ? ' nt' : f.weigh ? ' rs-mass' : ''}"><button data-rsdate="date" ${k} aria-label="${T[0]} · ${lab}">${esc(d.date.split('-').reverse().slice(0, 2).join('.'))}<small>${L('dz.', 'д.', 'd.')} ${no}</small></button><input inputmode="numeric" maxlength="5" placeholder="00:00" autocomplete="off" id="rst${pid}${i}" data-rsc="time" ${k} value="${esc(d.time)}" aria-label="${T[1]} · ${lab}">${f.nt || f.weigh ? '' : `<input inputmode="decimal" autocomplete="off" id="rsg${pid}${i}" data-rsc="given" ${k} value="${esc(d.given)}" aria-label="${T[2]} · ${lab}">`}${f.nt ? '' : `<input inputmode="decimal" autocomplete="off" id="rsw${pid}${i}" data-rsc="weight" ${k} value="${esc(d.weight)}" placeholder="—" aria-label="${T[f.weigh ? 2 : 3]} · ${lab}">`}${rows.length > 1 ? `<button class="wg-remove" data-rs="rowdel" data-v="${pid}|${i}" aria-label="${L('Usuń wiersz', 'Убрать строку', 'Remove row')} · ${lab}">${ic('x', 16)}</button>` : '<i></i>'}</div><div class="rsconf" id="rsk${pid}${i}" ${d.weight.trim() ? '' : 'hidden'}><span>${L('Wiarygodność ważenia', 'Достоверность взвешивания', 'Reliability of the weighing')}</span><div class="bl-seg three">${[3, 2, 1].map(c => `<button data-rs="conf" data-v="${pid}|${i}|${c}" aria-pressed="${d.conf === c}">${RS_CONF[c].n()}</button>`).join('')}</div></div>${rsNoteEdit(f, d, pid, i)}<div hidden></div>`; }).join('')}
    ${f.edit || f.nt ? '' : `<button class="wg-more" data-rs="rowadd" data-v="${pid}">${ic('plus', 16)}${L('Dodaj wiersz', 'Добавить строку', 'Add row')}</button>`}</section>`; }).join('');
  return `<div class="scrim" data-rs="close"></div><div class="bl-sheet full g-obs rssheet" role="dialog"><div class="grip"></div><div class="head"><h3>${ic(f.nt ? 'cam' : f.weigh ? 'rsScale' : 'bowl', 20)}${f.weigh ? L('Ważenie', 'Взвешивание', 'Weighing') : f.nt ? L('Komentarz i zdjęcia', 'Комментарий и фото', 'Comment and photos') : L('Karmienie i masa', 'Кормление и вес', 'Feeding and weight')}${f.slot ? ' · ' + f.slot : ''}</h3><button class="bl-x" data-rs="close" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 18)}</button></div><div class="shbody"><div class="formbody" data-noframe>
  ${F.length && !f.nt && !f.weigh ? `<section class="arrcard">${fld(L('Karma', 'Корм', 'Food'), F.length > 1 ? `<div class="bl-chips rschips">${F.map(x => `<button class="bl-chip phrase" data-rs="efood" data-v="${x.id}" aria-pressed="${x.id === f.food}">${esc(x.name)}</button>`).join('')}</div>` : `<b>${esc(F[0].name)}</b>`)}${cur && rsMix(cur) ? `<p class="tip">${esc(rsMix(cur))}</p>` : ''}</section>` : ''}
  ${who}
  <section class="arrcard wgcard">${blocks}${f.nt ? '' : `<small class="tip">${L('Masę można wpisać tylko wtedy, gdy była ważona. Samo ważenie bez karmienia też można zapisać.', 'Вес пиши, только если взвешивали. Можно записать и одно взвешивание без кормления.', 'Fill in the weight only when weighed. A weighing without feeding can be saved too.')}</small><small class="tip">${L('Wysoka: rano, na czczo. Niska: w ciągu dnia, po karmieniu. Im wyższa, tym mocniej ważenie liczy się w średniej gatunku.', 'Высокая — утром натощак, низкая — днём после кормления. Чем выше, тем сильнее взвешивание влияет на среднее по виду.', 'High: in the morning, before food. Low: in the day, after feeding. The higher it is, the more the weighing counts in the species average.')}</small>`}</section>
  ${f.err ? `<p class="err" id="ferr" role="alert">${esc(f.err)}</p>` : ''}</div>
  <button class="bl-btn solid save wide" data-rs="esave" ${f.busy ? 'disabled' : ''}>${f.busy ? L('Zapisuję…', 'Сохраняю…', 'Saving…') : L('Zapisz', 'Сохранить', 'Save')}</button>
  ${f.edit ? `<button class="bl-btn wide danger" data-rs="edel">${L('Usuń zapis', 'Удалить запись', 'Delete the entry')}</button>` : ''}</div></div>`;
}
function rsEntryRows(f) {
  const s = rsBy(f.sid), out = [], seen = new Set();
  for (const [pid, rows] of Object.entries(f.rows)) { const p = rsPart(pid), who = rsPName(p);
    for (const d of rows) {
      const q = rsVal(d.given), w = rsVal(d.weight); const note = (d.note || '').trim(); if (q == null && w == null && !note && !d.files.length && !(f.edit && phOf('study_entry', f.edit).length)) continue; const time = rsTime(d.time);
      const at = new Date(d.date + 'T' + (time || '00:00')), lab = who + ' · ' + d.date.split('-').reverse().join('.') + ' · ';
      if (!time) throw Error(lab + L('podaj godzinę', 'укажи время', 'enter the time'));
      if (!Number.isFinite(+at) || +at > Date.now() + 60000) throw Error(lab + L('data z przyszłości', 'дата в будущем', 'the date is in the future'));
      if (d.date < p.day1) throw Error(lab + L('przed pierwszym dniem badania', 'раньше первого дня исследования', 'before the first day of the study'));
      if (Number.isNaN(q) || q > 100000) throw Error(lab + L('sprawdź ilość karmy', 'проверь количество корма', 'check the amount of food'));
      if ((f.weigh && w == null) || Number.isNaN(w) || w === 0 || w > 1000000) throw Error(lab + L('sprawdź masę', 'проверь вес', 'check the weight'));
      const k = pid + d.date + time; if (seen.has(k)) throw Error(lab + L('powtórzona godzina', 'время повторяется', 'repeated time')); seen.add(k);
      out.push({participant_id: pid, food_id: q == null ? null : f.food, at: at.toISOString(), given: q, weight_g: w, weight_conf: w == null ? null : d.conf, slot: q == null ? null : d.slot || null, note: note || (q == null && w == null ? '' : null), files: d.files, study_id: s.id, department: s.department});
    } }
  if (!out.length) throw Error(f.weigh ? L('Wpisz masę', 'Впиши вес', 'Enter the weight') : f.nt ? L('Wpisz komentarz albo dodaj zdjęcie', 'Впиши комментарий или добавь фото', 'Write a comment or add a photo') : L('Wpisz karmę albo masę', 'Впиши корм или вес', 'Enter the food or the weight'));
  return out;
}
async function rsSaveEntry() {
  const f = st.rse; if (!f || f.busy || !canWrite()) return; let rows;
  try { rows = rsEntryRows(f); } catch (x) { f.err = x.message; return render(); }
  f.busy = 1; f.err = ''; render();
  try {
    if (f.edit) { const {participant_id, study_id, department, files, ...v} = rows[0]; rows[0].id = f.edit; rsPut('rse', must(await sb.from('study_entries').update(v).eq('id', f.edit).select().single())); }
    else { for (const r of rows) r.id = uuid(); for (const r of must(await sb.from('study_entries').insert(rows.map(({files, ...r}) => ({created_by: me, ...r}))).select())) rsPut('rse', r); }
    let bad = false; for (const r of rows) while (r.files.length) { try { await uploadPhoto(r.files[0].file, 'study_entry', r.id); } catch (e) { console.warn('study photo', e && (e.message || e)); bad = true; } URL.revokeObjectURL(r.files.shift().url); }
    st.rse = null; st.rsPick = null; toast(L('Zapisano', 'Сохранено', 'Saved') + (rows.length > 1 ? ': ' + rows.length : '') + (bad ? L('. Nie wszystkie zdjęcia dodano.', '. Не все фото загрузились.', '. Some photos failed to upload.') : ''));
  } catch (x) { f.busy = 0; f.err = rsDbErr(x); }
  render();
}

/* ---------- PDF ---------- */
async function rsDoc(s) {
  const T = RS_TYPES[s.kind] || RS_TYPES.feeding, F = rsFoods(s.id), P = rsParts(s.id), ph = F.flatMap(rsPhotos).concat(P.flatMap(p => rsNoted(p).flatMap(rsEPhotos)));
  await ensureUrls(ph.map(p => thumbOf(p.path)));
  const plot = (p, mode, name) => `<h4>${name}</h4><div class="rsdocp" data-theme="light">${rsLegend(s, mode, rsAvgOf(p, s))}${rsChart(p, s, mode, null, true)}</div>`, fname = id => (F.find(f => f.id === id) || {}).name || '';
  const part = p => { const days = rsDays(p), all = rsEntries(p), w = all.filter(e => e.weight_g != null), a = anById(p.animal_id);
    const facts = [[L('Pierwszy dzień', 'Первый день', 'First day'), `${rsDayW().toLowerCase()} ${rsN0(p)} — ${fDateY(rsMs(p.day1))}`], ...(a && a.ring ? [[L('Obrączka', 'Кольцо', 'Ring'), a.ring]] : []), [L('Karmienia', 'Кормления', 'Feedings'), `${days.reduce((n, d) => n + d.n, 0)} · ${rsQ(s, days.reduce((n, d) => n + (d.q || 0), 0))}`],
      [L('Masa', 'Вес', 'Weight'), w.length ? `${rsG(Number(w[0].weight_g))} → ${rsG(Number(w[w.length - 1].weight_g))}${w.length > 1 ? ` (${rsD(w[w.length - 1].weight_g - w[0].weight_g)})` : ''}` : '—']];
    return `<h2>${esc(rsPName(p))}</h2><table class="rptab">${repRows(facts)}</table>
    ${days.length ? plot(p, 'both', L('Karma na dobę i masa', 'Корм за сутки и вес', 'Food per day and weight')) + plot(p, 'food', L('Karma — każde karmienie', 'Корм — каждое кормление', 'Food — every feeding')) + (w.length ? plot(p, 'mass', L('Masa — każde ważenie', 'Вес — каждое взвешивание', 'Weight — every weighing')) : '') : ''}
    ${rsNoted(p).length ? `<h3>${L('Komentarze i zdjęcia', 'Комментарии и фото', 'Comments and photos')}</h3>${rsNoted(p).reverse().map(e => `<p class="rptx"><b>${rsDayW()} ${rsNoOf(p, rsT(e))} · ${fDateY(rsT(e))} ${fTime(rsT(e))}</b>${rsWhat(s, e) ? ' · ' + esc(rsWhat(s, e)) : ''} · ${esc(nameOf(e.created_by))}${(e.note || '').trim() ? '<br>' + esc(e.note) : ''}</p>${rsEPhotos(e).length ? `<div class="rpimgs">${rsEPhotos(e).map(x => urls.get(thumbOf(x.path))).filter(Boolean).map(u => `<img src="${esc(u)}" alt="">`).join('')}</div>` : ''}`).join('')}` : ''}
    <h3>${L('Dzień po dniu', 'По дням', 'Day by day')}</h3><table class="rptab an sm"><thead><tr><th>${rsDayW()}</th><th>${L('Data', 'Дата', 'Date')}</th><th>${L('Karmienia', 'Кормления', 'Feedings')}</th><th>${L('Karma', 'Корм', 'Food')} (${s.unit})</th><th>${L('Masa', 'Вес', 'Weight')} (g)</th><th>${L('Zmiana', 'Изменение', 'Change')}</th></tr></thead><tbody>${days.map(d => `<tr><td>${d.no}</td><td>${fDateY(rsMs(d.date))}</td><td>${d.n || '—'}</td><td>${d.q == null ? '—' : esc(rsNum(d.q))}</td><td>${d.w == null ? '—' : esc(rsNum(d.w))}</td><td>${d.dw == null ? '' : esc(rsD(d.dw))}</td></tr>`).join('')}</tbody></table>
    <h3>${L('Wszystkie zapisy', 'Все записи', 'All entries')}</h3><table class="rptab an sm"><thead><tr><th>${rsDayW()}</th><th>${L('Data i godzina', 'Дата и время', 'Date and time')}</th><th>${L('Karma', 'Корм', 'Food')}</th><th>${s.unit}</th><th>${L('Masa', 'Вес', 'Weight')} (g)</th><th>${L('Kto', 'Кто', 'Who')}</th></tr></thead><tbody>${all.map(e => `<tr><td>${rsNoOf(p, rsT(e))}</td><td>${fDateY(rsT(e))} ${fTime(rsT(e))}</td><td>${esc(fname(e.food_id))}</td><td>${e.given == null ? '' : esc(rsNum(e.given))}</td><td>${e.weight_g == null ? '' : esc(rsNum(e.weight_g)) + (rsConfTx(rsConf(e)) ? ` (${rsConfTx(rsConf(e))})` : '')}</td><td>${esc(nameOf(e.created_by))}</td></tr>`).join('')}</tbody></table>`; };
  const html = `<div class="rphead"><div><p class="rpkind">${L('Badanie', 'Исследование', 'Study')} · ${esc(T.n())}</p><h1>${esc(s.name)}</h1><p class="rpsum">${s.status === 'done' ? L('Zakończone', 'Завершено', 'Finished') + (s.ended ? ' ' + fDateY(rsMs(s.ended)) : '') : L('W toku', 'Идёт', 'In progress')} · ${fDateY(Date.now())}</p></div></div>${s.note ? `<p class="rptx">${esc(s.note)}</p>` : ''}
  <h2>${L('Karma', 'Корм', 'Food')}</h2>${F.map(f => `<h3>${esc(f.name)}</h3><p class="rptx">${[rsMix(f) && `<b>${esc(rsMix(f))}</b>`, esc(f.note || '')].filter(Boolean).join('<br>')}</p><div class="rpimgs">${rsPhotos(f).map(p => urls.get(thumbOf(p.path))).filter(Boolean).map(u => `<img src="${esc(u)}" alt="">`).join('')}</div>`).join('') || '<p class="rpmuted">—</p>'}
  ${P.map(part).join('')}${repFoot()}`;
  return {title: `${L('Badanie', 'Исследование', 'Study')} — ${s.name}`, html};
}

/* ---------- screens ---------- */
const _nowScreenRs = nowScreen;
nowScreen = function () { return st.scr === 'studies' ? studiesScreen() : st.scr === 'rscard' ? rsCard() : _nowScreenRs.apply(this, arguments); };
const _moreScreenRs = moreScreen;
moreScreen = function () {
  const h = _moreScreenRs.apply(this, arguments); if (!rsOn) return h;
  const i = h.lastIndexOf('<button', h.indexOf('data-scr="archive"')); if (i < 0) return h;
  return h.slice(0, i) + `<button class="mrow" data-scr="studies"><span class="mic2">${ic('flask', 20)}</span><span class="mt"><b>${L('Badania', 'Исследования', 'Research')}</b><small>${L('odchów ręczny: karma, masa, wykresy, raport', 'выкармливание человеком: корм, вес, графики, отчёт', 'hand-rearing: food, weight, charts, report')}</small></span><em>${D.rs.filter(s => s.status !== 'done').length}</em><span class="chev">${ic('chev', 16, 2.4)}</span></button>` + h.slice(i);
};
const rsViewer = () => st.rsPh ? `<div class="lbx rslbx"><button class="bl-x lbc" data-rs="photo" data-v="" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 18)}</button><div class="lbimg">${urls.get(st.rsPh) ? `<img src="${esc(urls.get(st.rsPh))}" alt="">` : ic('cam', 48)}</div></div>` : '';
const rsDirty = () => st.rsf ? !st.rsf.busy && rsStamp(st.rsf) !== st.rsf.was : st.rse ? !st.rse.busy && rsEStamp(st.rse) !== st.rse.was : false;
async function rsClose() {
  const f = st.rsf || st.rse; if (!f || f.busy) return;
  if (rsDirty() && !await askConfirm(L('Odrzucić zmiany?', 'Отменить изменения?', 'Discard changes?'), L('Wpisane dane nie zostaną zapisane.', 'Введённое не сохранится.', 'What you entered will not be saved.'), L('Odrzuć', 'Отменить', 'Discard'), true)) return render();
  st.rsf = st.rse = null; render();
}
if (typeof PC_DET !== 'undefined') PC_DET.push('rscard');
addEventListener('DOMContentLoaded', () => { // NAVK, go and currentScreen come from main.js; pc.js has wrapped currentScreen already
  NAVK.push('rsId', 'rsView', 'rsAni');
  const _go = go; go = function (o) { if (o && o.scr) { o = {rsView: '', ...o}; st.rsf = st.rse = null; st.rsPh = ''; if (o.scr !== st.scr || (o.rsId && o.rsId !== st.rsId)) { st.rsPick = null; st.rsOpen = null; } } return _go(o); };
  const _scr = currentScreen; currentScreen = function () {
    if (rsOn && !PC_NAV.some(x => x[0] === 'studies')) PC_NAV.splice(PC_NAV.length - 1, 0, ['studies', 'flask', () => L('Badania', 'Исследо­вания', 'Research')]);
    return _scr() + rsFormSheet() + rsEntrySheet() + rsViewer();
  };
  const _r = render; render = function () { _r(); if (['studies', 'rscard'].includes(st.scr)) document.querySelectorAll('.bl-nav [data-scr=more]').forEach(b => b.setAttribute('aria-current', 'page')); if (st.scr === 'rscard' && isPC()) document.querySelectorAll(`.pc-list [data-rs=open][data-v="${st.rsId}"]`).forEach(b => b.classList.add('pcsel')); };
});
addEventListener('popstate', e => {
  if (st.cf || document.querySelector('dialog.wg-picker[open]') || !(st.rsf || st.rse || st.rsPh)) return;
  e.stopImmediatePropagation(); history.pushState({v2: 1, nav: navOf()}, '');
  if (st.rsPh) { st.rsPh = ''; render(); } else rsClose();
}, true);

/* ---------- input and clicks ---------- */
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset || {};
  if (d.rsc && st.rse) { if (d.rsc === 'time' && /^\d{4}$/.test(t.value) && rsTime(t.value)) t.value = rsTime(t.value); st.rse.rows[d.owner][d.index][d.rsc] = t.value; if (d.rsc === 'weight') { const k = document.getElementById('rsk' + d.owner + d.index); if (k) k.hidden = !t.value.trim(); } return; }
  if (d.rsin && st.rsf) { const k = d.rsin.split('.'); let o = st.rsf; while (k.length > 1) o = o[k.shift()]; o[k[0]] = t.value; if (d.rsin === 'q' || d.rsin.endsWith('.day1')) later(render); }
});
document.addEventListener('focusout', e => { const t = e.target, d = t.dataset || {}; if (d.rsc !== 'time' || !st.rse || !st.rse.rows[d.owner]) return; const v = rsTime(t.value), x = st.rse.rows[d.owner][d.index]; if (v && x) t.value = x.time = v; });
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('.rs-part')) {
    const p = rsPart(t.value); if (!p || p.study_id !== st.rsId) return;
    st.rsAni = p.animal_id; st.rsPick = st.rsOpen = null;
    history.replaceState({v2: 1, nav: navOf()}, ''); return render();
  }
  if (t.dataset && t.dataset.rsefile != null && st.rse) { const [p, i] = t.dataset.rsefile.split('|'); for (const file of t.files) st.rse.rows[p][i].files.push({file, url: URL.createObjectURL(file)}); return render(); }
  if (!t.dataset || t.dataset.rsfile == null || !st.rsf) return;
  for (const file of t.files) st.rsf.foods[t.dataset.rsfile].files.push({file, url: URL.createObjectURL(file)}); render();
});
document.addEventListener('click', async e => {
  const q = e.target.closest && e.target.closest('[data-rec^="rs:"]'); // a point of «Wykres masy» that comes from a study
  if (q) { e.preventDefault(); e.stopImmediatePropagation(); const p = rsPart(q.dataset.rec.slice(3)); st.chart = null; if (p) { st.rsAni = p.animal_id; go({scr: 'rscard', rsId: p.study_id}); } return; }
  const dt = e.target.closest && e.target.closest('[data-rsdate]');
  if (dt && st.rse) { e.preventDefault(); e.stopImmediatePropagation(); const f = st.rse; return wgPicker(f, f.rows[dt.dataset.owner][dt.dataset.index], 'date', dt, () => st.rse === f, 'rsdate'); }
  const b = e.target.closest && e.target.closest('[data-rs]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const c = b.dataset.rs, v = b.dataset.v, f = st.rsf, n = st.rse, s = rsBy(st.rsId);
  if (c === 'page' && s) return go({rsView: v});
  if (c === 'open') { st.rsAni = null; return go({scr: 'rscard', rsId: v}); }
  if (c === 'openA') { const [id, a] = v.split('|'); st.rsAni = a; return go({scr: 'rscard', rsId: id}); }
  if (c === 'fold') { store.set(rsFoldKey(), rsFoldOpen() ? '0' : '1'); return render(); }
  if (c === 'sec') { store.set(rsShutKey(v), rsShut(v) ? '1' : '0'); render(); const t = document.querySelector(`[data-rs=sec][data-v="${v}"]`); if (t) t.focus({preventScroll: true}); return; }
  if (c === 'avg') { store.set('v2rsavg-' + (me || ''), rsAvgOn() ? '0' : '1'); return render(); }
  if (c === 'mode') { st.rsMode = v; return render(); }
  if (c === 'who') { st.rsAni = v; st.rsPick = null; st.rsOpen = null; return render(); }
  if (c === 'pick') { st.rsPick = +v; return render(); }
  if (c === 'day') { const k = rsCur(s).id + v; st.rsOpen = st.rsOpen === k ? null : k; st.rsPick = +v; return render(); }
  if (c === 'allnotes') { st.rsNt = v; return render(); }
  if (c === 'photo') { st.rsPh = v; if (v) await ensureUrls([v]); return render(); }
  if (c === 'pdf') return s && repOpen(rsDoc, s);
  if (c === 'close') return rsClose();
  if (!canWrite()) return;
  if (c === 'new') { rsOpenForm(); return render(); }
  if (c === 'form' || c === 'food') { rsOpenForm(v, c === 'food'); render(); if (c === 'food') { const i = document.getElementById('rsfn' + (st.rsf.foods.length - 1)); if (i) { i.scrollIntoView({block: 'center'}); i.focus({preventScroll: true}); } } return; }
  if (c === 'add' || c === 'weigh') {
    const study = c === 'weigh' ? s : rsBy(v);
    if (!study || study.status === 'done') return;
    const p = rsCur(study); rsOpenEntry(study.id, p && p.id);
    st.rse.weigh = c === 'weigh'; return render();
  }
  if (c === 'note' || c === 'food') store.set(rsShutKey(c === 'note' ? 'notes' : 'food'), '1'); // what is being added will be seen
  if (c === 'note') { const p = rsPart(v); if (p) rsOpenEntry(p.study_id, p.id, null, null, 1); render(); const i = document.getElementById('rsn' + v + '0'); if (i) i.focus({preventScroll: true}); return; }
  if (c === 'addA') { const [id, p] = v.split('|'); rsOpenEntry(id, p); return render(); }
  if (c === 'edit') { const x = D.rse.find(y => y.id === v); if (x && rsCanEdit(x)) rsOpenEntry(x.study_id, null, x); return render(); }
  if (c === 'end' && s) {
    const done = s.status === 'done'; if (!done && !await askConfirm(L('Zakończyć badanie?', 'Завершить исследование?', 'Finish the study?'), L('Dane i wykresy zostaną. Badanie można wznowić.', 'Данные и графики останутся. Исследование можно возобновить.', 'The data and charts stay. The study can be resumed.'), L('Zakończ', 'Завершить', 'Finish'))) return render();
    try { rsPut('rs', must(await sb.from('studies').update(done ? {status: 'active', ended: null} : {status: 'done', ended: ymd(Date.now())}).eq('id', s.id).select().single())); } catch (x) { toast(errText(x)); } return render();
  }
  if (f && !f.busy) {
    f.err = '';
    if (c === 'kind') f.kind = v; else if (c === 'unit') f.unit = v;
    else if (c === 'aniadd') { const a = anById(v); if (a && !(rsOne(f) && f.ani.length)) f.ani.push({animal: a.id, name: anLine(a), day1: ymd(Date.now()), no: '1'}); f.q = ''; }
    else if (c === 'anidel' || c === 'fooddel') {
      const l = c === 'anidel' ? f.ani : f.foods, x = l[v], old = c === 'anidel' ? !!x.id : !x.isNew;
      if (old && D.rse.some(y => y.participant_id === x.id || y.food_id === x.id)) f.err = L('Nie można usunąć: są już zapisy', 'Нельзя удалить: уже есть записи', 'Cannot remove: there are entries already');
      else { l.splice(v, 1); if (old) f.drop.push(c === 'anidel' ? ['study_animals', 'rsa', x.id] : ['study_foods', 'rsf', x.id]); }
    } else if (c === 'foodadd') f.foods.push(rsNewFood());
    else if (c === 'fdel') { const [i, j] = v.split('.'); URL.revokeObjectURL(f.foods[i].files.splice(j, 1)[0].url); }
    else if (c === 'phdel') { const p = D.ph.find(x => x.id === v); if (!p || !await askConfirm(L('Usunąć zdjęcie?', 'Удалить фотографию?', 'Delete photo?'), '', L('Usuń', 'Удалить', 'Delete'), true)) return render();
      try { await sb.storage.from(BUCKET).remove([p.path, thumbOf(p.path)]); must(await sb.from('photos').delete().eq('id', v)); D.ph = D.ph.filter(x => x.id !== v); } catch (x) { f.err = errText(x); } }
    else if (c === 'save') return rsSaveForm();
    else if (c === 'delete') {
      if (!await askConfirm(L('Usunąć badanie?', 'Удалить исследование?', 'Delete the study?'), L('Znikną też wszystkie karmienia, ważenia, komentarze i zdjęcia. Tego nie da się cofnąć.', 'Исчезнут и все кормления, взвешивания, комментарии и фото. Это нельзя отменить.', 'All feedings, weighings, comments and photos go too. This cannot be undone.'), L('Usuń', 'Удалить', 'Delete'), true)) return render();
      try { const paths = rsFoods(f.id).flatMap(rsPhotos).concat(D.rse.filter(e => e.study_id === f.id).flatMap(rsEPhotos)).flatMap(p => [p.path, thumbOf(p.path)]); if (paths.length) await sb.storage.from(BUCKET).remove(paths); must(await sb.from('studies').delete().eq('id', f.id)); D.rs = D.rs.filter(x => x.id !== f.id); for (const k of ['rsf', 'rsa', 'rse', 'rsp']) D[k] = D[k].filter(x => x.study_id !== f.id); st.rsf = null; toast(L('Usunięto', 'Удалено', 'Deleted')); return go({scr: 'studies'}); } catch (x) { f.err = errText(x); }
    }
    render(); if (c === 'foodadd') { const i = document.getElementById('rsfn' + (f.foods.length - 1)); if (i) { i.scrollIntoView({block: 'center'}); i.focus({preventScroll: true}); } } return;
  }
  if (n && !n.busy) {
    n.err = '';
    if (c === 'efood') n.food = v;
    else if (c === 'epart') { const same = !rsDirty(), l = Object.keys(n.rows); if (!n.rows[v]) n.rows[v] = [rsRow(n.rows[l[0]][0].date, n.rows[l[0]][0].time)]; else if (l.length > 1) delete n.rows[v]; if (same) n.was = rsEStamp(n); }
    else if (c === 'rowadd') { const l = n.rows[v]; l.push(rsRow(l[l.length - 1].date)); render(); const i = document.getElementById('rst' + v + (l.length - 1)); if (i) { i.scrollIntoView({block: 'nearest'}); i.focus({preventScroll: true}); } return; }
    else if (c === 'conf') { const [p, i, k] = v.split('|'); n.rows[p][i].conf = Number(k); }
    else if (c === 'ntopen') { const [p, i] = v.split('|'); n.rows[p][i].open = 1; render(); const t = document.getElementById('rsn' + p + i); if (t) t.focus({preventScroll: true}); return; }
    else if (c === 'efdel') { const [p, i, j] = v.split('|'); URL.revokeObjectURL(n.rows[p][i].files.splice(j, 1)[0].url); }
    else if (c === 'ephdel') { const p = D.ph.find(x => x.id === v); if (!p || !await askConfirm(L('Usunąć zdjęcie?', 'Удалить фотографию?', 'Delete photo?'), '', L('Usuń', 'Удалить', 'Delete'), true)) return render();
      try { await sb.storage.from(BUCKET).remove([p.path, thumbOf(p.path)]); must(await sb.from('photos').delete().eq('id', v)); D.ph = D.ph.filter(x => x.id !== v); } catch (x) { n.err = errText(x); } }
    else if (c === 'rowdel') { const [p, i] = v.split('|'); n.rows[p].splice(i, 1); }
    else if (c === 'esave') return rsSaveEntry();
    else if (c === 'edel') { if (!await askConfirm(L('Usunąć zapis?', 'Удалить запись?', 'Delete the entry?'), L('Tego nie da się cofnąć.', 'Это нельзя отменить.', 'This cannot be undone.'), L('Usuń', 'Удалить', 'Delete'), true)) return render();
      try { const paths = phOf('study_entry', n.edit).flatMap(p => [p.path, thumbOf(p.path)]); if (paths.length) await sb.storage.from(BUCKET).remove(paths); must(await sb.from('study_entries').delete().eq('id', n.edit)); D.rse = D.rse.filter(x => x.id !== n.edit); D.ph = D.ph.filter(x => !(x.owner_type === 'study_entry' && x.owner_id === n.edit)); st.rse = null; toast(L('Usunięto', 'Удалено', 'Deleted')); } catch (x) { n.err = errText(x); } }
    render();
  }
}, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-rs=fold]')) { e.preventDefault(); e.target.click(); } });

document.head.insertAdjacentHTML('beforeend', `<style>
:root{--rsw:#0b6b8f}[data-theme=dark]{--rsw:#7cc7e6}.rssvg{display:block;width:100%;max-width:520px;height:auto;margin:0 auto}.rssvg text{font:600 10.5px var(--font-text);font-variant-numeric:tabular-nums}
.rsg{stroke:var(--line);stroke-width:1}.rstx{fill:var(--muted)}.rstf{fill:var(--breed)}.rstw{fill:var(--rsw)}
.rsb{fill:color-mix(in srgb,var(--breed) 62%,var(--card))}.rsb.lt{fill:color-mix(in srgb,var(--breed) 34%,var(--card))}.rsb.dk{fill:color-mix(in srgb,var(--breed) 78%,var(--card))}.rsday.part{opacity:.6}.rsl{fill:none;stroke:var(--rsw);stroke-width:2.4;stroke-linejoin:round;stroke-linecap:round}.rsp{fill:var(--card);stroke:var(--rsw);stroke-width:2}
.rshit{fill:transparent;cursor:pointer}.rssel{fill:var(--soft);opacity:.75}
.rsleg{display:flex;flex-wrap:wrap;gap:4px 14px;font:600 12px/1.3 var(--font-text);color:var(--ink-2)}.rsleg span{display:inline-flex;align-items:center;gap:6px}.rsleg i{width:12px;height:10px;border-radius:3px;background:color-mix(in srgb,var(--breed) 62%,var(--card))}.rsleg i.two{background:linear-gradient(0deg,color-mix(in srgb,var(--breed) 34%,var(--card)) 50%,color-mix(in srgb,var(--breed) 78%,var(--card)) 50%);height:14px}.rsp.c3{fill:var(--rsw)}.rsp.c1{stroke:var(--muted);stroke-dasharray:2 1.6}.rsconf{margin:0 0 12px}.rsconf>span{display:block;margin-bottom:4px;font:600 12px/1.3 var(--font-text);color:var(--ink-2)}.rsconf .bl-seg button{padding-inline:4px}.rsav{fill:none;stroke-width:2.2;stroke-dasharray:6 3.5;stroke-linejoin:round}.rsavh{fill:none;stroke:var(--card);stroke-width:4.6;stroke-linejoin:round;opacity:.85}.rsav.q{stroke:var(--rsaq)}.rsav.w{stroke:var(--rsaw)}.rsleg i.aq,.rsleg i.aw{height:0;width:18px;border-radius:0;background:none;border-top:2.4px dashed var(--rsaq)}.rsleg i.aw{border-color:var(--rsaw)}.rsplot,.rsbox,.rsdocp{--rsaq:color-mix(in srgb,var(--breed) 55%,var(--ink));--rsaw:color-mix(in srgb,var(--rsw) 55%,var(--ink))}.rsread .rsnw{white-space:nowrap}.rsread small{display:block;margin-top:3px;font-weight:600;font-size:12.5px;color:var(--ink-2)}.rsavt span{display:grid;gap:3px}.rsavt small{display:block;font:500 12px/1.3 var(--font-text);color:var(--muted)}.rsavt:disabled i{opacity:.4}.rsleg i.pl{width:12px;height:14px;border:1.6px solid var(--ctl-line);border-radius:2px;background:none}.rsplanf rect{fill:none;stroke:var(--ctl-line);stroke-width:1.5}.rsplanf line{stroke:var(--ctl-line);stroke-width:1;stroke-dasharray:2 2}.rsleg i.w{height:3px;width:16px;background:var(--rsw)}
.rsread{margin:0;padding:9px 12px;border-radius:11px;background:var(--bg);font:700 13.5px/1.35 var(--font-text);text-align:center;text-wrap:balance}
.rsplot{display:flex;flex-direction:column;gap:10px;margin-top:16px;padding:12px;border-radius:var(--radius-card);background:var(--card);box-shadow:var(--shadow-card)}
.rswho{margin:10px 0;background:var(--card);box-shadow:var(--shadow-card)}.rsnote{white-space:pre-line}.rscs .topbar{gap:8px}.rsend{margin-top:16px}
.rschips{flex-wrap:wrap}.rschips .bl-chip{max-width:100%;overflow:hidden;text-overflow:ellipsis}
.rstab{border-radius:var(--radius-card);background:var(--card);box-shadow:var(--shadow-card);overflow:hidden}
.rsrow{display:grid;grid-template-columns:1fr 1.25fr 1.25fr 16px;gap:8px;align-items:center;width:100%;min-height:50px;padding:6px 14px;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:600 14px/1.25 var(--font-text);text-align:left;cursor:pointer;font-variant-numeric:tabular-nums}
.rsrow small{display:block;font:500 12px/1.3 var(--font-text);color:var(--muted)}.rsrow small.up{color:var(--keep)}.rsrow small.down{color:var(--health)}.rsrow[aria-expanded=true]>.bl-ico{transform:rotate(90deg)}.rsrow>.bl-ico{color:var(--muted)}
.rshead{min-height:36px;border-top:0;font:700 11.5px/1.2 var(--font-text);color:var(--muted);cursor:default}
.rsents{padding:2px 14px 8px;background:var(--bg)}.rsents button{display:grid;grid-template-columns:1fr 1.25fr 1.25fr 16px;gap:8px;align-items:center;width:100%;min-height:44px;padding:4px 0;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);font:500 13.5px/1.25 var(--font-text);text-align:left;cursor:pointer}.rsents button:first-child{border-top:0}.rsents button:disabled{cursor:default}.rsents small{display:block;color:var(--muted);font-size:12px;overflow-wrap:anywhere}.rsents .bl-ico{color:var(--muted)}
.rsfood{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:var(--radius-card);background:var(--card);box-shadow:var(--shadow-card)}.rsfood p{margin:0;color:var(--ink-2);white-space:pre-line}.rsfh{display:flex;align-items:center;gap:10px}.rsfood .rsfh{flex-wrap:wrap}.rsfh b{flex:1;min-width:0;font:700 15px/1.3 var(--font-text);overflow-wrap:anywhere}.rsmix{padding:4px 10px;border-radius:999px;background:var(--breed-soft);color:var(--breed);font:700 13px/1.3 var(--font-text)}
.rsnote1{padding:11px 13px;border:1px solid var(--line);border-radius:14px;background:var(--card)}.rsnote1 header{display:flex;align-items:flex-start;gap:10px;font:500 13px/1.35 var(--font-text)}.rsnote1 header b{flex:none;font-weight:700}.rsnote1 header>span{flex:1;min-width:0}.rsnote1 small{display:block;color:var(--muted);font-size:12px}.rsnote1 header button{flex:none;display:grid;place-items:center;width:44px;height:44px;margin:-10px -10px -8px 0;border:0;background:none;color:var(--muted);cursor:pointer}.rsnote1 p{margin:6px 0 0;font:500 14.5px/1.45 var(--font-text);white-space:pre-wrap;overflow-wrap:anywhere}.rsnote1 .cardscr .rssec{align-items:center}.rssech{flex:1;min-width:0;display:flex;align-items:center;gap:6px;min-height:40px;margin:-6px 0;padding:0;border:0;background:none;color:inherit;font:inherit;letter-spacing:inherit;text-transform:inherit;text-align:left;cursor:pointer}.rssech i{flex:none;display:flex;color:var(--muted);transform:rotate(90deg);transition:transform .15s}.rssech[aria-expanded=false] i{transform:none}.rssec .wcsum{flex:none;padding:4px 9px;border-radius:999px;background:var(--soft);color:var(--ink-2);font:700 12.5px/1 var(--font-text);letter-spacing:0}.rsphs{margin-top:9px}.rsents small.rsnt{grid-column:1/-1;color:var(--ink-2)}.rsnt span{white-space:nowrap}.rsnt .bl-ico{vertical-align:-2px}.rsntb{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:0 4px;border:0;background:none;color:var(--ink-2);font:600 13.5px/1 var(--font-text);cursor:pointer}.rsntf{display:grid;gap:10px;margin:10px 0 14px}.rsntf textarea{width:100%;min-height:76px;padding:11px 13px;line-height:1.4;resize:vertical}.rsline.nt{grid-template-columns:78px 92px 1fr}.rsphs{display:flex;flex-wrap:wrap;gap:8px}.rsph{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:76px;height:76px;padding:0;border:0;border-radius:13px;overflow:hidden;background:var(--soft);color:var(--ink-2);cursor:pointer}.rsph img{width:100%;height:100%;object-fit:cover}.rsph.add{border:1.5px dashed var(--ctl-line);background:none;font:600 11.5px/1 var(--font-text)}.rsph>button{position:absolute;right:0;top:0;width:32px;height:32px;display:grid;place-items:center;border:0;border-radius:0 0 0 12px;background:rgba(10,18,14,.7);color:#fff;cursor:pointer}
.rsbox{display:flex;flex-direction:column;gap:10px}.rsbox+.rsbox{margin-top:8px}.rsboxh{display:flex;align-items:center;gap:10px;width:100%;padding:0;border:0;background:none;color:var(--ink);text-align:left;cursor:pointer}.rsboxh .bl-av{width:40px;height:40px}.rsboxh>span:nth-child(2){flex:1;min-width:0}.rsboxh b{display:block;font:700 15px/1.25 var(--font-text)}.rsboxh small{display:block;margin-top:2px;font:500 12.5px/1.3 var(--font-text);color:var(--muted)}.rsacts{display:flex;flex-wrap:wrap;gap:8px}.rsacts .bl-btn{flex:1 1 130px;padding:0 10px}
.rsani{display:flex;flex-direction:column;gap:10px;padding:12px;border-radius:14px;background:var(--card)}.rsani .inp,.rsani textarea{background:var(--bg)!important;min-width:0}.rsani .lnkb{align-self:flex-start;min-height:32px}.rsmixin{display:flex;align-items:center;gap:8px}.rsmixin .inp{flex:1 1 60px;min-width:0;text-align:center}.rsmixin em{flex:none;font:600 13.5px/1.2 var(--font-text);font-style:normal;color:var(--muted)}.rslife{display:flex;align-items:center;min-height:48px;font:800 20px/1 var(--font-display)}.rsunit{justify-content:space-between}
.rssheet .wg-more{min-height:44px;border:0;cursor:pointer;font:700 14px/1.2 var(--font-text)}
.rsline{display:grid;grid-template-columns:54px 62px minmax(0,1fr) minmax(0,1fr) 28px;gap:5px;margin:6px 0;align-items:stretch;font-variant-numeric:tabular-nums}.rsline.wg-label{align-items:end;margin-top:10px}.rsline>*{min-width:0}
.rsline button,.rsline input{min-height:46px;padding:3px;border:1px solid transparent;border-radius:11px;background:var(--soft);color:var(--ink);font:600 14px/1.15 var(--font-text);text-align:center;cursor:pointer}.rsline button small{display:block;margin-top:2px;font:600 11px/1 var(--font-text);color:var(--muted)}.rsline input{width:100%;border-color:var(--ctl-line);background:var(--bg);font-size:16px;cursor:text}.rsline .wg-remove{background:none;color:var(--health)}
.rsdocp{max-width:560px;break-inside:avoid;color:#16201b}.repdoc .rsdocp .rsp{fill:#fff}.rslbx{position:absolute;inset:0;z-index:20}
/* one more item in the left menu: closer together in a low window, so it still fits without scrolling */
@media (min-width:700px) and (min-height:500px) and (max-height:680px){.pc-rail .logo{margin-bottom:14px!important}.pc-rail .add{margin-bottom:6px}.pc-rail .ni{padding:5px 2px!important;gap:2px}}
</style>`);
