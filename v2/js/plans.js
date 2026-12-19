// plans.js — v2: regular procedures («Zadania okresowe») and «did it happen?» questions for expected events (loads after place.js, before main.js).
// 1) A regular procedure is a record kind 'plan' (type 'obs', f.k 'plan') made for one animal, several or an enclosure (place.js list):
//    f.pk — 0 bath, 1 weighing (f.wu g / kg), 2 other (f.pname), 3 feeding, 4 stool (pm 5); f.ani — the animals (names), f.place — the enclosure (if made for one);
//    when (f.pm): 0 one day (f.d) · 1 a period (f.from – f.to) · 2 days of the week (f.wd, 0 = Monday) · 3 a day of the month (f.md; 31 = last day)
//    · 4 cyclic, the whole period to do it (every f.n weeks / months, or f.times_per times per week / month when f.freqmode = 1; f.unit 0 / 1); recurring ones from f.s, optionally until f.until.
//    One day → «Needs action» that day. A period → «Ongoing» with a counter («3 of 8»), the deadline and the list of animals: still to do on top
//    (weighing: a box for the weight — record 'weigh'; bath / other: «Done» — record 'proc'), done ones below — in «Ongoing» only a short line (N of M left, until), the list in the plan's record card. Each entry is a record of that animal ('proc', f.plan, f.occ = the
//    occurrence, f.batch — one row in the journals). All done (or skipped) today → «Finished tasks» with the list and undo; later gone. Deadline passed → «Overdue» in «Needs action»: fill in, «Move» (new date)
//    or «Skip». «End task» stops the plan. Moves, skips and the end are records 'plan_x' (f.act move / skip / end). Upcoming days are in the calendar.
// 2) Expected events (hatching after incubation, fledging after hatching, birth after mating — the calendar's expected events) whose date has
//    come: «Did it happen?» in «Needs action» with a comment box. «No» → record 'exq' (f.of, f.ev), asked again the next day; until then a short
//    line in «Finished tasks» with «Undo the answer» (and Undo in the toast). Move / skip / end also have Undo in the toast.
//    «Yes» → the form of that event opens (hatching / fledging / birth) for the animal, with the comment as its description.
BirdLog.icons.repeat = BirdLog.icons.repeat || '<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>';
KINDS.plan = ['health', 'repeat', () => L('Zaplanowane', 'Запланировано', 'Planned')]; // «Zaplanuj» in every category (18.12.2026, tasks.js)
KINDS.plan_x = ['keep', 'repeat', () => L('Zaplanowane — zmiana', 'Запланировано — изменение', 'Planned — change')];
KINDS.exq = ['breed', 'clock', () => L('Jeszcze nie nastąpiło', 'Ещё не произошло', 'Not yet happened')];
OPT.plk = () => LA(['Kąpiel', 'Ważenie', 'Inny zabieg'], ['Купание', 'Взвешивание', 'Другая процедура'], ['Bath', 'Weighing', 'Other procedure']);
OPT.plmode = () => LA(['Jeden dzień', 'Okres', 'Dni tygodnia', 'Dzień miesiąca', 'Co tydzień / miesiąc — cały okres'], ['Один день', 'Период', 'Дни недели', 'Число месяца', 'Раз в неделю / месяц — весь период'], ['One day', 'A period', 'Days of the week', 'Day of the month', 'Every week / month — the whole period']);
OPT.wday = () => LA(['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'Sb', 'Nd'], ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
OPT.plfreqmode = () => LA(['Raz na kilka tygodni / miesięcy', 'Kilka razy w tygodniu / miesiącu'], ['Раз в несколько недель / месяцев', 'Несколько раз в неделю / месяц'], ['Once every few weeks / months', 'Several times per week / month']);
OPT.plunit = () => LA(['tydzień', 'miesiąc'], ['неделя', 'месяц'], ['week', 'month']);
const PLK_ICON = ['bowl', 'scale', 'check'];

/* ---------- dates and occurrences ---------- */
const pDay = s => s ? new Date(s + 'T00:00').getTime() : NaN;
const dPlus = (ms, n) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n).getTime(); };
const mFirst = (ms, n = 0) => { const d = new Date(ms); return new Date(d.getFullYear(), d.getMonth() + n, 1).getTime(); };
const plName2 = p => p.f.pk === 2 ? (p.f.pname || OPT.plk()[2]) : OPT.plk()[p.f.pk ?? 0];
function plWhen(f) {
  if (f.pk === 4) return L('maks. ', 'макс. ', 'max. ') + f.gap + ' ' + OPT.gapUnit()[f.gapUnit];
  const n = +f.n || 1, u = +f.unit || 0;
  if (f.pm === 0) return f.d ? fDay(pDay(f.d)) : '';
  if (f.pm === 1) return f.from && f.to ? `${fDay(pDay(f.from))} – ${fDay(pDay(f.to))}` : '';
  if (f.pm === 2) return L('co tydzień: ', 'каждую неделю: ', 'weekly: ') + (f.wd || []).slice().sort().map(i => OPT.wday()[i]).join(', ');
  if (f.pm === 3) return L('co miesiąc, ', 'каждый месяц, ', 'monthly, ') + (+f.md >= 31 ? L('ostatni dzień', 'последний день', 'last day') : f.md + '.');
  if (f.pm === 4 && f.freqmode === 1) return u ? L(`${f.times_per} razy w miesiącu`, `${f.times_per} раз в месяц`, `${f.times_per} times per month`) : L(`${f.times_per} razy w tygodniu`, `${f.times_per} раз в неделю`, `${f.times_per} times per week`);
  if (f.pm === 4) return (n === 1 ? (u ? L('co miesiąc', 'раз в месяц', 'every month') : L('co tydzień', 'раз в неделю', 'every week')) : (u ? L(`co ${n} mies.`, `раз в ${n} мес.`, `every ${n} months`) : L(`co ${n} tyg.`, `раз в ${n} нед.`, `every ${n} weeks`))) + L(' — cały okres', ' — весь период', ' — the whole period');
  return '';
}
const plX = p => D.rec.filter(r => r.k === 'plan_x' && r.f.plan === p.id);
const plEnded = p => plX(p).some(r => r.f.act === 'end');
// occurrences whose start is not after «upto»: {key, from, to (deadline), day (a one-day occurrence)}
function plOccs(p, upto) {
  const f = p.f, out = [], start = pDay(f.s) || midnight(p.at), until = pDay(f.until), last = Math.min(upto, isNaN(until) ? Infinity : until);
  if (f.pm === 0) { const d = pDay(f.d); if (d <= upto) out.push({key: f.d, from: d, to: d, day: 1}); }
  else if (f.pm === 1) { const a = pDay(f.from), b = pDay(f.to); if (a <= upto) out.push({key: f.from, from: a, to: b}); }
  else if (f.pm === 2 || f.pm === 3) {
    for (let t = Math.max(start, dPlus(today0(), -400)); t <= last; t = dPlus(t, 1)) {
      const d = new Date(t), dim = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      if (f.pm === 2 ? (f.wd || []).includes((d.getDay() + 6) % 7) : d.getDate() === Math.min(+f.md || 1, dim)) out.push({key: ymd(t), from: t, to: t, day: 1});
    }
  } else if (f.pm === 4) {
    const n = Math.max(1, +f.n || 1), mon = +f.unit === 1, w0 = dPlus(start, -((new Date(start).getDay() + 6) % 7)), m0 = mFirst(start);
    for (let k = 0; k < 500; k++) {
      const a = mon ? mFirst(m0, k * n) : dPlus(w0, k * n * 7), b = mon ? dPlus(mFirst(m0, (k + 1) * n), -1) : dPlus(a, n * 7 - 1);
      if (a > last) break; if (b < dPlus(today0(), -400)) continue;
      out.push({key: ymd(a), from: Math.max(a, start), to: b});
    }
  }
  const xs = plX(p);
  for (const o of out) {
    const mv = xs.filter(r => r.f.occ === o.key && r.f.act === 'move').sort((x, y) => x.at - y.at).pop(); if (mv && pDay(mv.f.to)) o.to = pDay(mv.f.to), o.moved = 1;
    o.skip = xs.some(r => r.f.occ === o.key && r.f.act === 'skip');
  }
  return out;
}
const plAnis = p => (p.f.ani || []).map(anByName).filter(a => a && a.status !== 'out');
const plDone = (p, o) => D.rec.filter(r => r.f.plan === p.id && r.f.occ === o.key && r.k !== 'plan_x');
const plRequired = p => p.f.pm === 4 && p.f.freqmode === 1 ? Math.max(1, Math.min(100, Math.floor(+p.f.times_per || 1))) : 1;
const plState = (p, o) => { const done = plDone(p, o), an = plAnis(p), required = plRequired(p), count = a => done.filter(r => key(r.bird) === key(a.name)).length, ok = a => count(a) >= required; return {done, an, required, todo: an.filter(a => !ok(a)), have: an.filter(ok)}; };
// what «Now» shows for a plan today
function plTasks() {
  const T = [], t0 = today0();
  for (const p of D.rec.filter(r => r.k === 'plan' && !plEnded(r))) {
    if (!plAnis(p).length) continue;
    if (p.f.pk === 4) { T.push(...stoolTasks(p)); continue; }
    const all = plOccs(p, dPlus(t0, 400)).map(o => Object.assign(o, plState(p, o)));
    const list = all.filter(o => !o.skip && o.from <= t0 && o.todo.length);
    const late = list.filter(o => o.to < t0).slice(-3), now = list.filter(o => o.to >= t0 && (o.day ? o.to === t0 : o.from <= t0));
    for (const o of late.concat(now)) T.push(plCard(p, o, o.to < t0));
    // finished today (all done, or skipped today) → «Finished tasks», to check and undo
    for (const o of all) {
      const sk = o.skip && plX(p).filter(r => r.f.occ === o.key && r.f.act === 'skip' && r.at >= t0).pop();
      if (sk) { T.push(Object.assign(plCard(p, o, false), {need: false, when: '', doneToday: true, meta: L('Pominięto', 'Пропущено', 'Skipped'), actions: canEditRec(sk) ? `<div class="exqbox"><button class="bl-btn exqun" data-undorec="${esc(sk.id)}">${ic('back', 16)}${L('Cofnij', 'Отменить', 'Undo')}</button></div>` : ''})); continue; }
      if (!o.skip && !o.todo.length && o.done.some(r => r.at >= t0)) T.push(Object.assign(plCard(p, o, false), {need: false, when: '', doneToday: true,
        meta: L(`Zrobione: ${o.have.length} z ${o.an.length}`, `Сделано: ${o.have.length} из ${o.an.length}`, `Done: ${o.have.length} of ${o.an.length}`), actions: plActs(p, o, false, true)}));
    }
  }
  return T;
}
function plCard(p, o, late) {
  // line 1: the kind of task (bold, coloured); then the dates, the enclosure (or the animal / N animals), how often; a big «left / all» counter on the right
  const pl = p.f.place ? plByName(p.f.place) : null, an = o.an, need = late || !!o.day, n = an.length;
  const dates = (o.day ? fDay(o.to) : `${fDay(o.from)} – ${fDay(o.to)}`) + (o.moved ? L(' (przeniesione)', ' (перенесено)', ' (moved)') : '');
  const whom0 = pl ? plPath(pl) : n > 1 ? n + ' ' + L('zwierząt', 'животных', 'animals') : n ? anLine(an[0]) : '';
  const progress = o.required > 1 ? `${an.reduce((sum, a) => sum + Math.min(o.done.filter(r => key(r.bird) === key(a.name)).length, o.required), 0)}/${n * o.required}` : '';
  const whom = [whom0, progress, (p.f.by || []).length ? '→ ' + p.f.by.map(nameOf).join(', ') : ''].filter(Boolean).join(' · ');
  return {id: 'P' + p.id, g: 'keep', i: PLK_ICON[p.f.pk ?? 0], a: null, who: plName2(p), plan: p, occ: o, late, what: dates, meta: whom, meta2: p.f.pm >= 2 ? plWhen(p.f) : '',
    cnt: n > 1 ? [o.todo.length, n] : null, when: late ? L('Termin minął', 'Срок просрочен', 'Overdue') : o.day ? L('dziś', 'сегодня', 'today') : '', need,
    actions: need ? plActs(p, o, late) : '', list: plActs(p, o, late)};
}
// the list of animals in the card: still to do on top, done below
function plActs(p, o, late, fin) {
  const k = p.id + '|' + o.key, w = p.f.pk === 1, wu = p.f.wu || 'kg', st0 = st.plw || {};
  // species name: whole words, up to 2 lines in the normal size; only a name that needs more gets a smaller font (plFit after render)
  const nm = a => `<button type="button" class="pln2 plname" data-ani="${a.id}"><em>${esc(anTitle(a))}</em>${suffix(a) ? `<small>${esc(suffix(a))}</small>` : ''}</button>`; // opens the animal card
  const todo = o.todo.map(a => { const entries = o.done.filter(r => key(r.bird) === key(a.name)).sort((x, y) => y.at - x.at), latest = entries[0]; const progress = o.required > 1 ? `<span class="plv">${entries.length}/${o.required}</span>` : ''; const undo = latest && canEditRec(latest) ? `<button class="plun" data-undorec="${esc(latest.id)}" aria-label="${L('Cofnij ostatnie wykonanie', 'Отменить последнее выполнение', 'Undo last completion')}">${ic('x', 14, 2.4)}</button>` : ''; return `<div class="plrow"><span class="bl-av sm2">${esc(anInit(a))}</span>${nm(a)}${progress}${w ? `<span class="win"><input class="inp" inputmode="decimal" placeholder="0,00" data-plw="${k}|${a.id}" value="${esc(st0[k + '|' + a.id] || '')}" aria-label="${L('Masa', 'Вес', 'Weight')}"><em>${wu}</em></span>` : ''}<button class="bl-btn solid pldo" data-pldo="${k}|${a.id}" aria-label="${L('Zapisz', 'Сохранить', 'Save')}">${ic('check', 17, 2.6)}${w ? '' : `<span>${L('Zrobione', 'Сделано', 'Done')}</span>`}</button>${undo}</div>`; }).join('');
  const have = o.have.map(a => { const r = o.done.filter(x => key(x.bird) === key(a.name)).sort((x, y) => y.at - x.at)[0];
    return `<div class="plrow done"><span class="bl-av sm2">${esc(anInit(a))}</span>${nm(a)}<span class="plv">${ic('check', 14, 3)}${o.required > 1 ? `${Math.min(o.done.filter(x => key(x.bird) === key(a.name)).length, o.required)}/${o.required} · ` : ''}${r.f.w != null ? `${esc(String(r.f.w))} ${esc(r.f.wu || wu)} · ` : ''}${fTime(r.at)}</span>${canEditRec(r) ? `<button class="plun" data-undorec="${esc(r.id)}" aria-label="${L('Cofnij', 'Отменить', 'Undo')}">${ic('x', 14, 2.4)}</button>` : ''}</div>`; }).join('');
  const mv = st.plmv === k ? `<div class="plmvbox"><input type="date" class="inp" data-plmvd="${k}" value="${esc(st.plmvd || ymd(dPlus(today0(), 1)))}" min="${ymd(today0())}"><button class="bl-btn solid" data-plmvok="${k}">${L('Przenieś', 'Перенести', 'Move')}</button></div>` : '';
  if (fin) return `<div class="plbox"><div class="pllist">${have}</div></div>`;
  return `<div class="plbox"><div class="pllist">${todo}${have}</div>${mv}<div class="plfoot"><button class="bl-btn" data-plmvt="${k}">${L('Jutro', 'Завтра', 'Tomorrow')}</button><button class="bl-btn" data-plmv="${k}">${ic('cal', 16)}${L('Przenieś', 'Перенести', 'Move')}</button><button class="bl-btn" data-plskip="${k}">${L('Pomiń', 'Пропустить', 'Skip')}</button><button class="bl-btn icon" data-plend="${p.id}" aria-label="${L('Zakończ zadanie', 'Завершить задачу', 'End task')}" title="${L('Zakończ zadanie', 'Завершить задачу', 'End task')}">${ic('x', 16)}</button></div></div>`;
}

/* ---------- expected events: did it happen? ---------- */
const EXQ_NEXT = {incub: 'hatch', hatch: 'fledge', mate: 'birth'};
function exqTasks() {
  const T = [], t0 = today0();
  for (const [day, l] of calEvents()) for (const e of l) {
    if (!e.exp || !e.r || !EXQ_NEXT[e.r.k]) continue;
    const at = e.at || (() => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m, d).getTime(); })();
    if (midnight(at) > t0) continue;
    const ev = EXQ_NEXT[e.r.k];
    const a = anByName(e.r.bird), no = D.rec.filter(x => x.k === 'exq' && x.f.of === e.r.id && x.f.ev === ev && x.at >= t0).pop();
    if (no) { // «not yet» today — asked again tomorrow; until then a short line with «Undo» (a wrong tap)
      T.push({id: 'Q' + e.r.id, g: 'breed', i: kIcon(ev), a: null, who: e.label, bird: e.r.bird, sp: e.r.sp, exq: e.r, what: fDay(at), meta: (a ? anLine(a) + ' · ' : '') + L('Jeszcze nie — zapytam jutro', 'Ещё нет — спрошу завтра', 'Not yet — I will ask tomorrow') + (no.note ? ' · ' + no.note : ''), need: false, doneToday: true,
        actions: canEditRec(no) ? `<div class="exqbox"><button class="bl-btn exqun" data-undorec="${esc(no.id)}">${ic('back', 16)}${L('Cofnij odpowiedź', 'Отменить ответ', 'Undo the answer')}</button></div>` : ''});
      continue;
    }
    T.push({id: 'Q' + e.r.id, g: 'breed', i: kIcon(ev), a: null, who: e.label, bird: e.r.bird, sp: e.r.sp, exq: e.r, late: midnight(at) < t0,
      what: fDay(at), meta: (a ? anLine(a) + ' · ' : '') + L('Czy nastąpiło?', 'Произошло?', 'Did it happen?'), when: midnight(at) < t0 ? L('Termin minął', 'Срок просрочен', 'Overdue') : L('dziś', 'сегодня', 'today'), need: true,
      actions: `<div class="exqbox"><input class="inp" data-exqn="${e.r.id}" value="${esc((st.exqn || {})[e.r.id] || '')}" placeholder="${L('Komentarz (opcjonalnie)', 'Комментарий (необязательно)', 'Comment (optional)')}"><div class="exqb"><button class="bl-btn solid" data-exq="${e.r.id}" data-ans="1">${ic('check', 17, 2.6)}${L('Tak', 'Да', 'Yes')}</button><button class="bl-btn" data-exq="${e.r.id}" data-ans="0">${L('Jeszcze nie', 'Ещё нет', 'Not yet')}</button></div></div>`});
  }
  return T;
}
function plFit() {
  document.querySelectorAll('#app .pln2 em').forEach(e => {
    e.classList.remove('s', 'xs'); e.style.webkitLineClamp = 'unset';
    for (const c of ['s', 'xs']) { if (e.scrollHeight <= parseFloat(getComputedStyle(e).lineHeight) * 2 + 1) break; e.classList.add(c); }
    e.style.webkitLineClamp = '';
  });
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); plFit(); }; });
addEventListener('resize', () => plFit());

/* ---------- «Now», calendar ---------- */
// plan / question cards: the kind of task as a bold coloured first line; overdue → red frame and a softly blinking red «Overdue»
const _taskHTMLPl = taskHTML;
taskHTML = function (x) {
  const h = _taskHTMLPl(x); if (!x.plan && !x.exq) return h;
  let o = h.replace('class="bl-task ', `class="bl-task plt${x.late ? ' plate' : ''} `);
  if (x.meta2) { const i = o.indexOf('<span class="meta">'), j = i < 0 ? -1 : o.indexOf('</span>', i); if (j >= 0) o = o.slice(0, j + 7) + `<span class="meta">${esc(x.meta2)}</span>` + o.slice(j + 7); }
  if (x.cnt && !x.doneToday) o = o.replace('<div class="tt">', `<div class="tt"><span class="plcnt" title="${L('zostało', 'осталось', 'left')}"><span class="pcn">${x.cnt[0]}<i>/${x.cnt[1]}</i></span><small>${L('zostało', 'осталось', 'left')}</small></span>`);
  return o;
};
const _taskCardsPl = taskCards;
// regular procedures waiting for action within a period go first in «Ongoing» (they need doing, just not today)
taskCards = function () { const P = plTasks(); return P.filter(x => x.need).concat(exqTasks(), P.filter(x => !x.need), _taskCardsPl()); };
const _calEventsPl = calEvents;
calEvents = function () {
  const ev = _calEventsPl(), t0 = today0(), to = dPlus(t0, 62);
  for (const p of D.rec.filter(r => r.k === 'plan' && !plEnded(r))) for (const o of plOccs(p, to)) {
    if (o.skip || o.from < t0) continue;
    const k = dayKey(o.from); if (!ev.has(k)) ev.set(k, []);
    ev.get(k).push({g: 'keep', icn: PLK_ICON[p.f.pk ?? 0], exp: 1, r: p, at: o.from, label: plName2(p) + (o.day ? '' : ' · ' + L('do ', 'до ', 'until ') + fDay(o.to))});
  }
  return ev;
};

/* ---------- the form ---------- */
const _stepWhatPl = stepWhat;
stepWhat = function () {
  let h = _stepWhatPl(); const f = F(); if (!f || f.edit || !tgt().length || h.includes('data-kind="stool"')) return h;
  // in «Health», right after «Ważenie» (weigh.js), else at the end of «Health»
  // planning itself is «Zaplanuj», the first button of every category (tasks.js)
  const btn = `<button class="tbtn" data-kind="stool"><span class="bl-badge sm">${ic('clock',18)}</span><span>${kName('stool')}</span></button>`;
  const w = h.indexOf('<button class="tbtn" data-kind="weigh">'), we = w < 0 ? -1 : h.indexOf('</button>', w) + 9;
  if (we > 8) return h.slice(0, we) + btn + h.slice(we);
  const i = h.indexOf('<div class="g-health">'), j = i < 0 ? -1 : h.indexOf('</div></div>', i);
  return j < 0 ? h : h.slice(0, j) + btn + h.slice(j);
};
function planForm() {
  const f = F(), v = f.fv, date = (k, lab) => fld(lab, `<input type="date" class="inp" data-in="fv.${k}" value="${esc(v[k] || '')}">`);
  if (v.s == null && !f.edit) v.s = ymd(Date.now());
  if (v.freqmode == null) v.freqmode = 0;
  if (v.sample && v.smat == null) { v.smat = v.sample.mat || []; v.slab = v.sample.lab || ''; }
  const pm = v.pm, often = pm === 0 ? 'once' : pm === 1 ? 'period' : pm >= 2 && pm <= 4 ? 'reg' : '';
  // «Co?»: the actions of the category the form was opened from (tasks.js tkKinds); «Kto wykona»
  const kinds = tkKinds(v);
  const also = '';
  const sample = v.sample ? fieldHTML(['chips', 'smat', L('Materiał', 'Материал', 'Material'), 'smat', 1, 'x']) + fieldHTML(['text', 'slab', L('Laboratorium / komu oddać', 'Лаборатория / кому отдать', 'Lab / hand to'), L('np. Vetlab Wrocław', 'напр. Vetlab Wrocław', 'e.g. Vetlab Wrocław')]) : '';
  const quick = [[0, L('Dziś', 'Сегодня', 'Today')], [1, L('Jutro', 'Завтра', 'Tomorrow')], [7, L('Za tydzień', 'Через неделю', 'In a week')]].map(([n, t]) => `<button type="button" class="bl-chip phrase" data-tkday="${n}" aria-pressed="${v.d === ymd(today0() + n * DAY + 12 * 3600e3)}">${t}</button>`).join('');
  const sched = often === 'once' ? fld(L('Dzień', 'День', 'Day'), `<div class="bl-chips tkquick">${quick}</div><input type="date" class="inp" data-in="fv.d" value="${esc(v.d || '')}">`)
    : often === 'period' ? `<div class="frow">${date('from', L('Od', 'С', 'From'))}${date('to', L('Do (termin)', 'До (крайний срок)', 'Until (deadline)'))}</div>`
    : often === 'reg' ? fld(L('Jak', 'Как', 'How'), `<div class="bl-chips">${[2, 3, 4].map(i => `<button class="bl-chip phrase" data-fv="pm" data-i="${i}" data-m="" aria-pressed="${pm === i}">${esc(OPT.plmode()[i])}</button>`).join('')}</div>`)
      + (pm === 2 ? fieldHTML(['chips', 'wd', L('Które dni', 'Какие дни', 'Which days'), 'wday', 1])
      : pm === 3 ? fld(L('Który dzień miesiąca', 'Какое число', 'Day of the month'), `<div class="numrow">${inpt('fv.md', v.md, '15', 'inputmode="numeric"')}<em>${L('31 = ostatni', '31 = последнее', '31 = last')}</em></div>`)
      : fieldHTML(['chips', 'freqmode', L('Jak liczyć', 'Как считать', 'Frequency type'), 'plfreqmode']) + fld(v.freqmode === 1 ? L('Ile razy', 'Сколько раз', 'How many times') : L('Co ile', 'Раз в сколько', 'How often'), `<div class="numrow">${inpt(v.freqmode === 1 ? 'fv.times_per' : 'fv.n', v.freqmode === 1 ? v.times_per : v.n, v.freqmode === 1 ? '2' : '1', 'inputmode="numeric"')}</div>`) + fieldHTML(['chips', 'unit', '', 'plunit']))
      + `<div class="frow">${date('s', L('Od', 'С', 'From'))}${date('until', L('Do kiedy (opcjonalnie)', 'До какого числа (необязательно)', 'Until (optional)'))}</div>`
    : '';
  const oftenRow = fld(L('Jak często', 'Как часто', 'How often'), `<div class="bl-chips tkoften">${[['once', L('Raz', 'Один раз', 'Once')], ['period', L('W okresie', 'В течение срока', 'Within a period')], ['reg', L('Regularnie', 'Регулярно', 'Regularly')]].map(([k, t]) => `<button class="bl-chip phrase" data-tkof="${k}" aria-pressed="${often === k}">${t}</button>`).join('')}</div>`);
  const units = v.pk === 1 ? fld(L('Jednostka', 'Единица', 'Unit'), `<div class="seg2">${['g', 'kg'].map(u => `<button data-fv="wu" data-u="${u}" aria-pressed="${(v.wu || 'kg') === u}">${u}</button>`).join('')}</div>`) : '';
  return `<div class="formbody">${targetChip(!!f.edit)}${fld(L('Co', 'Что', 'What'), kinds)}${also}${v.pk === 2 && !v.sample && !v.act ? fld(L('Nazwa', 'Название', 'Name'), inpt('fv.pname', v.pname, L('np. przycięcie pazurów', 'напр. подрезка когтей', 'e.g. claw trim'))) : ''}${sample}${units}
  ${v.pk === 4 ? stoolSchedule(v, date) : oftenRow + sched}
  ${fieldHTML(['staff', 'by', L('Kto wykona', 'Кто выполнит', 'Who will do it')]).replace('class="bl-field ', 'class="bl-field fr-new ')}
  <label class="bl-field"><span>${L('Opis', 'Описание', 'Description')}</span>${area('note', f.note)}</label></div>${saveBtn()}`;
}
const _genericFormPl = genericForm;
genericForm = function () { const f = F(); return f && f.kind === 'plan' ? planForm() : _genericFormPl(); };
const _saveFormPlan = saveForm;
saveForm = async function () {
  const f = F(); if (!f || f.kind !== 'plan') return _saveFormPlan();
  const v = f.fv, err = m => { f.err = m; render(); }, list = f.edit ? (v.ani || []).map(anByName).filter(Boolean) : tgt();
  if (v.pk == null) return err(L('Wybierz, co robić', 'Выбери, что делать', 'Choose what to do'));
  if (v.sample) {
    const mat = (v.smat || []).filter(x => typeof x === 'string' ? x.trim() : true);
    if (!mat.length) return err(L('Wybierz materiał', 'Выбери материал', 'Choose the material'));
    v.pk = 2; v.pname = L('Próbka do badania', 'Проба на анализ', 'Lab sample') + ': ' + pick('smat', mat) + (String(v.slab || '').trim() ? ' → ' + String(v.slab).trim() : '');
  }
  if (v.act && v.pk === 2) v.pname = kName(v.act);
  if (v.pk === 2 && !String(v.pname || '').trim()) return err(L('Podaj nazwę', 'Укажи название', 'Enter the name'));
  if (v.pk === 4) {
    if (!/^[1-9]\d{0,3}$/.test(v.gap) || ![0,1,2].includes(v.gapUnit) || !Number.isFinite(pDay(v.s)))
      return err(L('Podaj odstęp (1-9999) i datę', 'Укажи интервал (1-9999) и дату', 'Enter an interval (1-9999) and date'));
    v.pm = 5;
  }
  if (v.pm == null || (v.pm === 5 && v.pk !== 4)) return err(L('Wybierz, kiedy', 'Выбери, когда', 'Choose when'));
  const bad = L('Uzupełnij termin', 'Заполни срок', 'Fill in the dates');
  if (v.pm === 0 && !pDay(v.d)) return err(bad);
  if (v.pm === 1 && !(pDay(v.from) <= pDay(v.to))) return err(bad);
  if (v.pm === 2 && !(v.wd || []).length) return err(L('Wybierz dni tygodnia', 'Выбери дни недели', 'Pick the days of the week'));
  if (v.pm === 3 && !(+v.md >= 1 && +v.md <= 31)) return err(L('Dzień miesiąca: 1–31', 'Число месяца: 1–31', 'Day of the month: 1–31'));
  if (v.pm === 4 && v.unit == null) return err(L('Wybierz: tydzień czy miesiąc', 'Выбери: неделя или месяц', 'Pick week or month'));
  if (v.pm === 4 && v.freqmode === 1 && (!/^[0-9]+$/.test(String(v.times_per || '')) || +v.times_per < 1 || +v.times_per > 100)) return err(L('Podaj liczbę od 1 do 100', 'Укажи число от 1 до 100', 'Enter a number from 1 to 100'));
  if (!list.length) return err(L('Zaznacz zwierzęta', 'Отметь животных', 'Tick the animals'));
  const keep = {5: ['gap','gapUnit','s'], 0: ['d'], 1: ['from', 'to'], 2: ['wd', 's', 'until'], 3: ['md', 's', 'until'], 4: ['n', 'unit', 's', 'until', 'freqmode', 'times_per']}[v.pm];
  const o = {pk: v.pk, pm: v.pm, ani: list.map(a => a.name)};
  if (v.pk === 2) o.pname = String(v.pname).trim(); if (v.pk === 1) o.wu = v.wu || 'kg';
  if (v.act && v.pk === 2) o.act = v.act; if ((v.by || []).length) o.by = v.by;
  if (v.sample && v.pk === 2) o.sample = {mat: (v.smat || []).filter(x => typeof x === 'string' ? x.trim() : true), lab: String(v.slab || '').trim()};
  for (const k of keep) if (v[k] != null && v[k] !== '') o[k] = ['md', 'n', 'times_per'].includes(k) ? Math.max(1, Math.round(num(v[k]) || 1)) : v[k];
  if (v.pm === 4 && v.freqmode === 1) o.n = 1; else { delete o.times_per; delete o.freqmode; }
  const p = f.target === 'place' ? plById(f.plc) : null; if (p) o.place = p.name; else if (f.edit && v.place) o.place = v.place;
  f.busy = 1; f.err = ''; render();
  try {
    if (f.edit) await updateRecord(f.edit, o, f.note.trim(), f.edit.at);
    else await addRecord('plan', p ? p.name : list[0].name, list.length === 1 ? list[0].species_id : null, o, f.note.trim(), Date.now());
    st.add = null; st.multi = new Set(); toast(L('Zadanie zapisane', 'Задача сохранена', 'Task saved'));
  } catch (x) { f.busy = 0; f.err = errText(x); }
  render();
};
const _recTitlePl = recTitle;
recTitle = function (r) {
  if (r.k === 'plan') return kName('plan') + ': ' + plName2(r) + ' · ' + plWhen(r.f);
  if (r.k === 'plan_x') { const p = D.rec.find(x => x.id === r.f.plan), n = p ? plName2(p) : kName('plan');
    return r.f.act === 'end' ? L('Zakończono: ', 'Завершено: ', 'Ended: ') + n : r.f.act === 'skip' ? L('Pominięto: ', 'Пропущено: ', 'Skipped: ') + n : L('Przeniesiono: ', 'Перенесено: ', 'Moved: ') + n + (r.f.to ? ' → ' + fDay(pDay(r.f.to)) : ''); }
  if (r.k === 'exq') return L('Jeszcze nie: ', 'Ещё нет: ', 'Not yet: ') + kName(r.f.ev).toLowerCase();
  if (r.k === 'proc' && r.f.pname) return kName('proc') + ': ' + r.f.pname + (r.f.w ? ` · ${r.f.w} ${r.f.wu || 'kg'}` : '');
  return _recTitlePl(r);
};
const _recWhoPl = recWho;
recWho = function (r) { if (r.k === 'plan' && !r.f.place && (r.f.ani || []).length > 1) return (r.f.ani || []).length + ' ' + L('zwierząt', 'животных', 'animals'); return _recWhoPl(r); };

// the record card of a plan: what / when / who instead of the transfer fields, and the list of animals to mark (as in «Now»)
const _recDetailsPl = recDetails;
recDetails = function (r) {
  if (r.k !== 'plan') return _recDetailsPl(r);
  const an = (r.f.ani || []).map(anByName).filter(Boolean);
  return [[L('Co', 'Что', 'What'), plName2(r)], [L('Termin', 'Срок', 'When'), plWhen(r.f)]].concat((r.f.by || []).length ? [[L('Kto wykona', 'Кто выполнит', 'Who'), r.f.by.map(nameOf).join(', ')]] : []).concat([ [L('Zwierzęta', 'Животные', 'Animals'), r.f.place ? plPathName(r.f.place) + ' · ' + an.length : String(an.length)]].concat(plEnded(r) ? [[L('Stan', 'Статус', 'Status'), L('zakończone', 'завершено', 'ended')]] : []));
};
const _recCardPl = recCard;
recCard = function () {
  let h = _recCardPl(); const r = D.rec.find(x => x.id === st.rec); if (!r || r.k !== 'plan') return h;
  if ((r.f.ani || []).length > 1) h = h.replace(/<button class="bl-whochip" data-ani="[^"]*">[\s\S]*?<\/button>/, '');
  const live = r.f.pk === 4 || plEnded(r) ? [] : plTasks().filter(x => x.plan.id === r.id);
  let body = live.map(x => `<div class="rcact g-keep plrc"><p class="rcwhen">${ic(x.need ? 'clock' : 'cal', 15)}<b>${x.occ.to < today0() ? L('Termin minął · ', 'Срок просрочен · ', 'Overdue · ') : ''}${esc(x.what)}${x.cnt ? ' · ' + L(`zostało ${x.cnt[0]} z ${x.cnt[1]}`, `осталось ${x.cnt[0]} из ${x.cnt[1]}`, `${x.cnt[0]} of ${x.cnt[1]} left`) : ''}</b></p>${canWrite() ? x.list : ''}</div>`).join('');
  if (r.f.pk === 4 && !plEnded(r)) body = stoolPlanCard(r);
  if (!body) {
    const nx = plEnded(r) ? null : plOccs(r, dPlus(today0(), 400)).find(o => !o.skip && o.from > today0());
    const an = (r.f.ani || []).map(anByName).filter(Boolean);
    body = `<div class="rcact g-keep plrc">${nx ? `<p class="rcwhen">${ic('cal', 15)}${L('Następny termin: ', 'Следующий срок: ', 'Next: ')}<b>${fDay(nx.from)}${nx.day ? '' : ' – ' + fDay(nx.to)}</b></p>` : ''}<div class="pllist">${an.map(a => `<button class="plrow plgo" data-ani="${a.id}"><span class="bl-av sm2">${esc(anInit(a))}</span><span class="pln2"><em>${esc(anTitle(a))}</em>${suffix(a) ? `<small>${esc(suffix(a))}</small>` : ''}</span>${ic('chev', 16, 2.4)}</button>`).join('')}</div></div>`;
  }
  const s0 = h.indexOf('<div class="scroll">'), j = [h.indexOf('<div class="bl-row" style="gap:6px;margin-top:10px"><button class="bl-btn" style="flex:1" data-editrec', s0), h.indexOf('<div class="sec">', s0)].filter(v => v > s0).sort((a, c) => a - c)[0];
  return j ? h.slice(0, j) + body + h.slice(j) : h;
};

/* ---------- journals: a task done for several animals is one row; the details are on the record page ---------- */
const nAnimals = n => n + ' ' + (lang === 'ru' ? (n % 10 === 1 && n % 100 !== 11 ? 'животное' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'животных' : 'животных') : lang === 'en' ? (n === 1 ? 'animal' : 'animals') : (n === 1 ? 'zwierzę' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'zwierzęta' : 'zwierząt'));
const batchOf = r => r.f.batch ? D.rec.filter(x => x.f.batch === r.f.batch).sort((x, y) => x.at - y.at) : [];
function batchTitle(r) {
  const p = r.f.plan ? D.rec.find(x => x.id === r.f.plan) : null;
  if (p) return plName2(p);
  if (r.k === 'proc') return r.f.kind && r.f.kind.length ? pick(r.f.m ? 'proc_m' : 'proc', r.f.kind) : r.f.pname || kName('proc');
  return r.k === 'score' ? kName('score') : recTitle(r).replace(/ · [\d.,]+ (k?g)$/, '');
}
batchHTML = function (rs) {
  const r = rs[0], via = r.f.via ? plPathName(r.f.via) : '';
  return recHTML(r).replace(/<b>[\s\S]*?<\/b><span>[\s\S]*?<\/span>/, `<b>${esc(batchTitle(r))} · ${esc(nAnimals(rs.length))}</b><span>${esc(via || L('kilka zwierząt', 'несколько животных', 'several animals'))}</span>`).replace(/<small class="nt">[\s\S]*?<\/small>/, '');
};
// the record page of such an entry: all the animals of that task with their values (each opens its own record)
const _recCardB = recCard;
recCard = function () {
  const h = _recCardB(), r = D.rec.find(x => x.id === st.rec), all = r ? batchOf(r) : []; if (all.length < 2) return h;
  const val = x => x.f.w != null ? `${x.f.w} ${x.f.wu || 'kg'}` : x.k === 'score' ? scSummary(x.f) : '';
  const rows = all.map(x => { const a = anByName(x.bird); return `<button class="plrow plgo${x.id === r.id ? ' cur' : ''}" data-rec="${x.id}"><span class="bl-av sm2">${esc(a ? anInit(a) : '?')}</span><span class="pln2"><em>${esc(a ? anTitle(a) : x.bird)}</em>${a && suffix(a) ? `<small>${esc(suffix(a))}</small>` : ''}</span><span class="plv">${esc(val(x))}${val(x) ? ' · ' : ''}${fDay(x.at)} ${fTime(x.at)}</span>${ic('chev', 16, 2.4)}</button>`; }).join('');
  const b = `<div class="sec"><span>${esc(batchTitle(r))} · ${L('wszystkie', 'все', 'all')}</span><span>${all.length}</span></div><div class="pllist plbatch">${rows}</div>`;
  const s0 = h.indexOf('<div class="scroll">'), j = [h.indexOf('<div class="bl-row" style="gap:6px;margin-top:10px"><button class="bl-btn" style="flex:1" data-editrec', s0), h.indexOf('<div class="sec">', s0)].filter(v => v > s0).sort((a, c) => a - c)[0];
  return j ? h.slice(0, j) + b + h.slice(j) : h;
};

/* ---------- actions ---------- */
const plFind = k => { const [pid, occ] = k.split('|'); return {p: D.rec.find(r => r.id === pid), occ}; };
async function plEntry(k, aid) {
  const {p, occ} = plFind(k), a = anById(aid); if (!p || !a) return;
  const w = p.f.pk === 1, raw = (st.plw || {})[k + '|' + aid], val = w ? num(raw) : null;
  if (w && !(val > 0)) return toast(L('Wpisz masę', 'Впиши вес', 'Enter the weight'));
  const mam = isMammal(spBy(a.species_id)), round = plDone(p, {key: occ}).filter(r => key(r.bird) === key(a.name)).length + 1, f = {plan: p.id, occ, batch: p.id + '|' + occ + (plRequired(p) > 1 ? '|' + round : '')};
  if (p.f.pk === 1) Object.assign(f, {w: val, wu: p.f.wu || 'kg'});
  else if (p.f.pk === 0) f.kind = [mam ? 6 : 8]; else f.pname = p.f.pname;
  if (mam && p.f.pk !== 1) f.m = 1; if (p.f.place) f.via = p.f.place;
  const r = await addRecord(p.f.pk === 1 ? 'weigh' : 'proc', a.name, a.species_id, f, '', Date.now()); // weighing is its own kind (weigh.js)
  if (st.plw) delete st.plw[k + '|' + aid];
  toast(L('Zapisano w karcie: ', 'Записано в карточку: ', 'Saved to the card: ') + (suffix(a) || anTitle(a)), {recs: [r.id]});
}
async function plMark(k, act, extra) {
  const {p, occ} = plFind(k); if (!p) return;
  return addRecord('plan_x', p.bird, p.sp, Object.assign({plan: p.id, occ, act}, p.f.place ? {place: p.f.place, noani: 1} : {}, extra || {}), '', Date.now());
}
document.addEventListener('input', e => {
  const d = e.target.dataset || {};
  if (d.plw) { st.plw = st.plw || {}; st.plw[d.plw] = e.target.value; }
  if (d.plmvd) st.plmvd = e.target.value;
  if (d.exqn) { st.exqn = st.exqn || {}; st.exqn[d.exqn] = e.target.value; }
});
document.addEventListener('keydown', e => { const d = e.target.dataset || {}; if (e.key === 'Enter' && d.plw) { e.preventDefault(); const b = document.querySelector(`[data-pldo="${d.plw}"]`); if (b) b.click(); } });
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-pldo],[data-plmv],[data-plmvt],[data-plmvok],[data-plskip],[data-plend],[data-exq]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation(); if (st.plbusy) return;
  const d = b.dataset;
  if (d.plmv) { st.plmv = st.plmv === d.plmv ? null : d.plmv; st.plmvd = ''; return render(); }
  st.plbusy = 1;
  try {
    if (d.pldo) { const i = d.pldo.lastIndexOf('|'); await plEntry(d.pldo.slice(0, i), d.pldo.slice(i + 1)); }
    else if (d.plmvt) { const to = ymd(dPlus(today0(), 1)), x = await plMark(d.plmvt, 'move', {to}); toast(L('Przeniesiono na jutro', 'Перенесено на завтра', 'Moved to tomorrow'), {recs: [x.id]}); }
    else if (d.plmvok) { const to = st.plmvd || ymd(dPlus(today0(), 1)); if (!(pDay(to) >= today0())) toast(L('Wybierz dzień od dziś', 'Выбери день не раньше сегодня', 'Pick today or later')); else { const x = await plMark(d.plmvok, 'move', {to}); st.plmv = null; toast(L('Przeniesiono na ', 'Перенесено на ', 'Moved to ') + fDay(pDay(to)), {recs: [x.id]}); } }
    else if (d.plskip) { const x = await plMark(d.plskip, 'skip'); toast(L('Pominięto', 'Пропущено', 'Skipped'), {recs: [x.id]}); }
    else if (d.plend) { st.plbusy = 0; if (!(await askConfirm(L('Zakończyć zadanie?', 'Завершить задачу?', 'End the task?'), L('Nie będzie już pojawiać się w „Teraz” ani w kalendarzu. Wpisy zostaną.', 'Она больше не будет появляться в «Сейчас» и в календаре. Записи останутся.', 'It will no longer show in “Now” or the calendar. Records stay.'), L('Zakończ', 'Завершить', 'End'), true))) return; st.plbusy = 1;
      const p = D.rec.find(r => r.id === d.plend); if (p) { const x = await addRecord('plan_x', p.bird, p.sp, Object.assign({plan: p.id, act: 'end'}, p.f.place ? {place: p.f.place, noani: 1} : {}), '', Date.now()); toast(L('Zadanie zakończone', 'Задача завершена', 'Task ended'), {recs: [x.id]}); } }
    else if (d.exq) {
      const r = D.rec.find(x => x.id === d.exq), note = String((st.exqn || {})[d.exq] || '').trim(), ev = r && EXQ_NEXT[r.k];
      if (r && ev) {
        if (d.ans === '0') { const x = await addRecord('exq', r.bird, r.sp, {of: r.id, ev}, note, Date.now()); toast(L('Zapytam jutro', 'Спрошу завтра', 'I will ask tomorrow'), {recs: [x.id]}); }
        else {
          const pair = ev === 'birth' ? matingParents(r, D.rec.filter(x => x.k === 'mate')) : {};
          const a = pair.mother || anByName(r.bird);
          const fv = pair.mother ? {par: [pair.mother.name, ...(pair.father ? [pair.father.name] : [])]} : {};
          st.plbusy = 0; newAdd({step: 'form', kind: ev, target: 'animal', ani: a ? a.id : null, fv, note, from: 'direct'});
          if (st.exqn) delete st.exqn[d.exq]; return render();
        }
        if (st.exqn) delete st.exqn[d.exq];
      }
    }
  } catch (x) { toast(errText(x)); }
  st.plbusy = 0; render();
}, true);
document.head.insertAdjacentHTML('beforeend', '<style>.bl-task .plbox,.bl-task .exqbox{grid-column:1/-1;display:flex;flex-direction:column;gap:8px;margin-top:8px}.pllist{display:flex;flex-direction:column;gap:6px}'
  + '.plrow{display:flex;align-items:center;gap:6px;min-height:48px;padding:4px 5px 4px 6px;border-radius:12px;background:var(--bg)}.plrow>b{flex:1;min-width:0;font:600 14px/1.25 var(--font-text);overflow-wrap:anywhere}.plrow .win{flex:none;width:auto;display:flex;align-items:center;gap:3px}.plrow .win .inp{width:62px;min-height:40px;padding:0 8px;text-align:right}.plrow .win em{font-style:normal;color:var(--muted);font:600 13px var(--font-text)}'
  + '.plrow>.bl-av{width:30px;height:30px;font-size:11px;flex:none}.plrow .pldo{flex:none;min-height:40px;padding:0 11px;display:flex;align-items:center;gap:6px}.plrow.done{opacity:.62;background:none}.plrow .plv{display:flex;align-items:center;gap:4px;font:600 13px/1.2 var(--font-text);color:var(--keep)}.plrow .plun{flex:none;width:32px;height:32px;border:0;border-radius:50%;background:none;color:var(--muted);display:flex;align-items:center;justify-content:center;cursor:pointer}'
  + '.plfoot{display:flex;gap:6px}.plfoot .bl-btn{min-height:40px;display:flex;align-items:center;gap:6px}.plfoot .bl-btn:not(.icon){flex:1;justify-content:center}.plmvbox{display:flex;gap:6px}.plmvbox .inp{flex:1;min-width:0}'
  + '.pln2{flex:1;min-width:0;display:flex;flex-direction:column}.pln2 em{font:600 14px/1.2 var(--font-text);font-style:normal;color:var(--accent);overflow-wrap:normal;word-break:normal;hyphens:none;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}.pln2 em.s{font-size:12.5px}.pln2 em.xs{font-size:11.5px}.pln2 small{font:600 13px/1.25 var(--font-text);color:var(--ink)}.plrc .plbox{margin-top:4px}.plrc .rcwhen{flex-wrap:wrap}.plgo{width:100%;border:0;color:var(--ink);text-align:left;cursor:pointer}.plgo>svg{color:var(--muted)}'
  + '.pc-list .bl-task:has(>.plbox,>.exqbox){grid-template-columns:auto minmax(0,1fr) auto!important}.pc-list .bl-task:has(>.plbox,>.exqbox)>.when{grid-column:3!important}'
  + '.bl-task.plt .who{font:800 16px/1.25 var(--font-display,var(--font-text));color:var(--g);letter-spacing:-.01em}.bl-task.plt .what{font-weight:600;color:var(--ink)}'
  + '.plcnt{float:right;display:flex;flex-direction:column;align-items:center;min-width:58px;margin:0 0 4px 10px;padding:5px 8px 4px;border:2px solid var(--g);border-radius:12px;color:var(--g);background:color-mix(in srgb, var(--g) 7%, var(--card))}.plcnt .pcn{font:800 22px/1 var(--font-display,var(--font-text));font-variant-numeric:tabular-nums}.plcnt .pcn i{font-style:normal;font-size:14px;opacity:.75}.plcnt small{font:700 10px/1.2 var(--font-text);text-transform:uppercase;letter-spacing:.04em;opacity:.8}'
  + '.pc-list .bl-task.plt>.tt{display:block}.pc-list .bl-task.plt>.tt>*{display:block}.pc-list .bl-task.plt>.tt>.plcnt{display:flex}.bl-task.plt>.tt>.plcnt{display:flex}.bl-task.plate .plcnt{border-color:var(--health);color:var(--health)}'
  + '.bl-task.plate{box-shadow:inset 0 0 0 2px var(--health),var(--shadow-card)}.bl-task.plate .when{color:var(--health);animation:plblink 1.8s ease-in-out infinite}@keyframes plblink{50%{opacity:.3}}@media (prefers-reduced-motion:reduce){.bl-task.plate .when{animation:none}}'
  + '.plname{padding:0;border:0;background:none;text-align:left;cursor:pointer;font:inherit}.plname:hover em,.plname:focus-visible em{text-decoration:underline}'
  + '.plbatch{margin-top:6px}.plbatch .plrow{background:var(--card);box-shadow:var(--shadow-card)}.plbatch .plrow.cur{box-shadow:inset 0 0 0 2px var(--g,var(--accent)),var(--shadow-card)}.plbatch .plv{color:var(--ink-2);white-space:nowrap}'
  + '.exqun{align-self:flex-start;min-height:40px;display:flex;align-items:center;gap:6px}.exqb{display:flex;gap:6px}.exqb .bl-btn{flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px}</style>');

// A rolling interval (pk 4, pm 5) has no fixed calendar occurrences.
// Only a dated stool entry restarts it. Delay records belong to one cycle.
KINDS.stool = ['health', 'clock', () => L('Wypróżnienie','Дефекация','Defecation')];
KINDS.stool_delay = ['health', 'clock', () => L('Odłóż przypomnienie','Отложить напоминание','Snooze reminder')];
OPT.gapUnit = () => LA(['dni','tyg.','mies.'],['дн.','нед.','мес.'],['days','wk','mo']);
function stoolSchedule(v, date) {
  v.gap ??= 1;
  v.gapUnit ??= 2;
  return fld(L('Maksymalny odstęp','Максимальный интервал','Maximum interval'),
    inpt('fv.gap',v.gap,'1','inputmode="numeric" maxlength="4"'), 'fr-new') +
    fieldHTML(['chips','gapUnit','','gapUnit']) + date('s', L('Początek obserwacji','Начало наблюдения','Start monitoring')) +
    `<p class="tip">${L('Każdy wpis rozpoczyna nowy okres. Przypomnienie pojawi się dzień po terminie.','Каждая запись запускает отсчёт заново. Напоминание появится на следующий день после срока.','Each entry restarts the interval. The reminder appears the day after the deadline.')}</p>`;
}
function stoolState(p,a,now = Date.now()) {
  const {s,gap,gapUnit} = p.f, start = pDay(s), n = +gap, today = midnight(now);
  const rows = D.rec.filter(r => (r.k === 'stool' || r.k === 'stool_delay') && r.at <= now &&
    key(r.bird) === key(a.name) && (!r.department || !a.department || r.department === a.department));
  const latest = match => rows.reduce((best,r) => match(r) && (!best || r.at > best.at) ? r : best, null);
  const last = latest(r => r.k === 'stool' && r.at >= start);
  const from = last ? midnight(last.at) : start, cycle = last?.id || 'start';
  const due = gapUnit === 2 ? Math.min(dPlus(mFirst(from,n),new Date(from).getDate()-1),dPlus(mFirst(from,n+1),-1))
    : dPlus(from,n * (gapUnit === 1 ? 7 : 1));
  const delay = latest(r => r.k === 'stool_delay' && r.f.parentPlan === p.id && r.f.cycle === cycle);
  const until = pDay(delay?.f.to);
  const meta = (last ? L('Ostatni wpis','Последняя запись','Last entry') : L('Od','С','Since')) + ' ' + fDay(from) +
    ' · ' + L('Termin','Срок','Due') + ' ' + fDay(due);
  return {cycle, due, meta, until, overdue: today > due && !(today < until)};
}
function stoolButtons(p,a,state) {
  const data = `data-stool="${esc(a.id)}" data-parent="${esc(p.id)}"`;
  return `<div class="stool-actions">${state.overdue ? `<b>${L('Czy było wypróżnienie?','Была ли дефекация?','Was there a bowel movement?')}</b>` : ''}
    <div class="bl-row"><button class="bl-btn solid grow" ${data}>${ic('plus',17)}${state.overdue ? L('Tak, dodaj wpis','Да, добавить запись','Yes, add entry') : L('Dodaj wpis','Добавить запись','Add entry')}</button>
    ${state.overdue ? `<button class="bl-btn" ${data} data-delay>${ic('clock',17)}${L('Odłóż','Отложить','Snooze')}</button>` : ''}</div></div>`;
}
function stoolTasks(p) {
  return plAnis(p).flatMap(a => {
    const state = stoolState(p,a);
    if (!state.overdue) return [];
    return [{id:'P'+p.id+':'+a.id, plan:p, a, g:'health', i:'clock', late:true, need:true,
      what:L('Brak wpisu o wypróżnieniu','Нет записи о дефекации','No bowel movement recorded'),
      meta:state.meta, actions:stoolButtons(p,a,state)}];
  });
}
function stoolPlanCard(p) {
  return plAnis(p).map(a => {
    const state = stoolState(p,a);
    return `<div class="rcact g-health plrc"><b>${esc(anLine(a))}</b><p>${esc(state.meta)}</p>
      ${state.until > today0() ? L('Odłożono do ','Отложено до ','Snoozed until ') + fDay(state.until) : ''}
      ${canWrite() ? stoolButtons(p,a,state) : ''}</div>`;
  }).join('') + (canWrite() ? `<button class="bl-btn" data-plend="${esc(p.id)}">${L('Zakończ zadanie','Завершить задачу','End task')}</button>` : '');
}
const tomorrowStool = () => ymd(dPlus(today0(),1));
document.addEventListener('click',e => {
  const b = e.target.closest('[data-stool]');
  if (!b || !canWrite()) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const a = anById(b.dataset.stool), p = D.rec.find(r => r.id === b.dataset.parent);
  if (!p || !a || plEnded(p)) return;
  const delay = b.hasAttribute('data-delay');
  newAdd({step:'form',kind:delay ? 'stool_delay' : 'stool',ani:a.id,from:'direct',
    fv:delay ? {parentPlan:p.id,cycle:stoolState(p,a).cycle,to:tomorrowStool()} : {}});
  render();
},true);
const _stoolForm = genericForm;
genericForm = function () {
  const f = F();
  if (f?.kind !== 'stool_delay') return _stoolForm();
  return `<div class="formbody">${targetChip(true)}
    ${fld(L('Przypomnij ponownie','Напомнить снова','Remind me on'),`<input type="date" class="inp" min="${tomorrowStool()}" data-in="fv.to" value="${esc(f.fv.to)}">`)}
    <label class="bl-field"><span>${L('Komentarz (opcjonalnie)','Комментарий (необязательно)','Comment (optional)')}</span>${area('note',f.note)}</label></div>${saveBtn(L('Odłóż','Отложить','Snooze'))}`;
};
const _stoolSave = saveForm;
saveForm = async function () {
  const f = F();
  if (f?.kind === 'stool_delay' && !(pDay(f.fv.to) > today0())) {
    f.err = L('Wybierz przyszłą datę','Выбери будущую дату','Choose a future date'); render(); return;
  }
  if (f?.kind === 'stool' && atMs() > Date.now()) {
    f.err = L('Data z przyszłości','Дата из будущего','Date in the future'); render(); return;
  }
  return _stoolSave();
};
const _stoolTitle = recTitle;
recTitle = function(r) {
  return r.k === 'stool_delay' ? kName('stool') + L(' · odłożono do ',' · отложено до ',' · snoozed until ') + fDay(pDay(r.f.to)) : _stoolTitle(r);
};
