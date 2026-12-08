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
// The form may save one record with a partner, or one row per selected animal.
function matingParents(r, mates) {
  const subject = anByName(r.bird);
  if (!subject || subject.grp || !isMammal(spBy(subject.species_id))) return {};
  const withName = (r.f || {}).with;
  let partner = withName && anByName(withName);
  if (!withName && r.by && Number.isFinite(r.created)) {
    const batch = mates.filter(x => x.sp === r.sp && x.by === r.by && x.at === r.at && Math.abs(x.created - r.created) < 60000);
    if (batch.length === 2) {
      const other = batch.find(x => x.id !== r.id);
      if (other && (!other.f.with || key(other.f.with) === key(r.bird))) partner = anByName(other.bird);
    }
  }
  const parents = [subject, partner].filter(a => a && !a.grp && a.species_id === subject.species_id && a.department === subject.department);
  return {mother: parents.find(a => a.sex === 'f'), father: parents.find(a => a.sex === 'm')};
}
function expectedBirths() {
  const mates = D.rec.filter(r => r.k === 'mate'), latest = new Map(), estimates = new Map();
  for (const r of mates) {
    const {mother, father} = matingParents(r, mates);
    if (!mother || gone(mother.name)) continue;
    const prev = latest.get(mother.id);
    // For two rows of the same mating, open the mother's original journal entry.
    if (!prev || r.at > prev.r.at || (r.at === prev.r.at && key(r.bird) === key(mother.name))) {
      latest.set(mother.id, {r, mother, father});
    }
  }
  const out = [];
  for (const {r, mother, father} of latest.values()) {
    const name = key(mother.name);
    if (D.rec.some(b => b.k === 'birth' && b.at > r.at && [b.bird, ...((b.f && b.f.par) || [])].some(n => key(n) === name))) continue;
    if (!estimates.has(mother.species_id)) estimates.set(mother.species_id, gestStats(spBy(mother.species_id)).est);
    const days = estimates.get(mother.species_id), at = r.at + days * DAY;
    if (!days || Date.now() > at + 14 * DAY) continue;
    const who = anLine(mother) + (father ? ' · ' + L('Ojciec', 'Отец', 'Father') + ': ' + father.name : '');
    out.push({at, days, r: {...r, bird: mother.name, __who: who}});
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
    const rel = key(e.r.bird || '') === k || ((e.r.k === 'hatch' || e.r.k === 'incub') && typeof brdNames === 'function' && brdNames(e.r).includes(k));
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

const _recDetailsBirth = recDetails;
recDetails = function (r) {
  const rows = _recDetailsBirth(r);
  if (r.k === 'mate' || r.k === 'birth') {
    const father = r.k === 'mate' ? matingParents(r, D.rec.filter(x => x.k === 'mate')).father
      : (r.f.par || []).map(anByName).find(a => a && a.sex === 'm');
    if (father) rows.push([L('Ojciec', 'Отец', 'Father'), father.name]);
  }
  return rows;
};
