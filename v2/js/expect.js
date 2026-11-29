// expect.js — v2: expected births and expected events in the animal card (loads after frame.js).
// 1) Mammals: «Expected birth» = mating («Kopulacja») + gestation. Gestation = average of the species card value
//    (info.gest_days) and our own cases (mating → birth of the same animals). Several matings of the same pair close
//    together count once (the latest). Gone once a birth is recorded for these animals after the mating; kept 14 days
//    after the expected date. Shown in the calendar like the other expected events.
// 2) Animal card, «Journal»: first the expected events of this animal (date, then the event: hatching, fledging, birth,
//    end of treatment), then the records as before.

const gestStats = s => {
  const ref = +spInfo(s).gest_days || 0, obs = [];
  if (ref) for (const b of D.rec) if (b.k === 'birth') {
    const a = anByName(b.bird); if (!a || a.species_id !== s.id) continue;
    const names = [b.bird, ...((b.f && b.f.par) || [])].map(key);
    const m = D.rec.filter(x => x.k === 'mate' && x.at < b.at && (names.includes(key(x.bird)) || names.includes(key((x.f || {}).with || '')))
      && b.at - x.at >= ref * 0.5 * DAY && b.at - x.at <= ref * 1.5 * DAY).sort((x, y) => y.at - x.at)[0];
    if (m) obs.push(Math.round((b.at - m.at) / DAY));
  }
  const v = (ref ? [ref] : []).concat(obs);
  return {ref, obs, est: v.length ? Math.round(v.reduce((x, y) => x + y, 0) / v.length) : 0};
};
const mateNames = m => [m.bird, (m.f || {}).with].filter(n => n && n !== '?').map(key);
function expectedBirths() {
  const out = [], cache = new Map(), est = s => { if (!cache.has(s.id)) cache.set(s.id, gestStats(s).est); return cache.get(s.id); };
  const mates = D.rec.filter(r => r.k === 'mate').sort((a, b) => a.at - b.at);
  for (const m of mates) {
    const a = anByName(m.bird), s = a && spBy(a.species_id); if (!s || !isMammal(s) || gone(m.bird)) continue;
    const d = est(s); if (!d) continue;
    const nm = mateNames(m);
    if (mates.some(x => x.at > m.at && x.at - m.at < d * DAY && mateNames(x).some(n => nm.includes(n)))) continue; // a later mating of the same pair
    if (D.rec.some(b => b.k === 'birth' && b.at > m.at && [b.bird, ...((b.f && b.f.par) || [])].map(key).some(n => nm.includes(n)))) continue;
    const at = m.at + d * DAY; if (Date.now() > at + 14 * DAY) continue;
    out.push({at, r: m, days: d});
  }
  return out;
}
const _calEventsEx = calEvents;
calEvents = function () {
  const ev = _calEventsEx(), cmp = (x, y) => (x.exp ? 1 : 0) - (y.exp ? 1 : 0) || y.r.at - x.r.at, srt = Array.prototype.sort;
  for (const x of expectedBirths()) {
    const k = dayKey(x.at); if (!ev.has(k)) { const l = []; l.sort = function () { return srt.call(this, cmp); }; ev.set(k, l); }
    ev.get(k).push({g: 'breed', icn: kIcon('birth'), exp: 1, r: x.r, at: x.at, label: L('Spodziewany poród', 'Ожидаются роды', 'Expected birth')});
  }
  return ev;
};
// species card: forecast of gestation from our cases
const _speciesCardEx = speciesCard;
speciesCard = function () {
  let h = _speciesCardEx(); const s = spBy(st.sp); if (!s || !isMammal(s)) return h;
  const S = gestStats(s); if (!S.obs.length) return h;
  const t = `${L('Ciąża', 'Беременность', 'Gestation')}</dt><dd>`, i = h.indexOf(t); if (i < 0) return h;
  const j = h.indexOf('</dd>', i);
  return h.slice(0, j) + ` <span class="brdo">(${esc(brdOurs(S.obs))})</span><small class="brdp">${L('Prognoza: ≈ ', 'Прогноз: ≈ ', 'Forecast: ≈ ')}${dni(S.est)}</small>` + h.slice(j);
};
// animal card: expected events first in the journal
function animalExpected(a) {
  const k = key(a.name), out = [];
  for (const [day, l] of calEvents()) for (const e of l) {
    if (!e.exp || !e.r) continue;
    const at = e.at || (() => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m, d, 12).getTime(); })();
    if (at < today0() - 14 * DAY) continue;
    const rel = key(e.r.bird || '') === k || (e.r.k === 'mate' && key((e.r.f || {}).with || '') === k) || ((e.r.k === 'hatch' || e.r.k === 'incub') && typeof brdNames === 'function' && brdNames(e.r).includes(k));
    if (rel) out.push(Object.assign({}, e, {at}));
  }
  return out.sort((x, y) => x.at - y.at);
}
const _animalCardEx = animalCard;
animalCard = function () {
  const h = _animalCardEx(), a = anById(st.ani); if (!a) return h;
  const ex = animalExpected(a); if (!ex.length) return h;
  const t = `<div class="sec"><span>${L('Dziennik', 'Журнал', 'Journal')}</span>`, i = h.lastIndexOf(t); if (i < 0) return h;
  const j = h.indexOf('<div class="stack">', i); if (j < 0) return h;
  const dayL = ms => new Date(ms).getFullYear() === new Date().getFullYear() ? fDay(ms) : new Date(ms).toLocaleDateString(LOC(), {day: 'numeric', month: 'long', year: 'numeric'});
  const rows = ex.map(e => `<div class="bl-day log-day">${esc(dayL(e.at))}</div><button class="bl-rec g-${e.g} guessrow recbtn" data-rec="${e.r.id}">${badge(e.g, e.icn, 'sm')}<div><b>${L('Spodziewane: ', 'Ожидается: ', 'Expected: ')}${esc(e.label)}</b><span>${esc(recWho(e.r))}</span></div><time></time></button>`).join('');
  return h.slice(0, j + 19) + rows + h.slice(j + 19).replace(`<p class="empty">${L('Brak wpisów', 'Записей пока нет', 'No records yet')}</p>`, '');
};
