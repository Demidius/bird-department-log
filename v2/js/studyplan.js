// studyplan.js — «Plan karmienia» of a study (owner's request, 25.12.2026; see research.js): feeding times for one day or a period, with a push reminder.
// Table study_plans (migration 20261225_research.sql): participant_id (null — all animals of the study), day_from, day_to (null — until the study ends),
// times ['07:00', …], food_id, amount (one portion for every time) or amounts (a portion for each time, in the order
// of times) — all optional, remind (profile ids), lead (0 / 15 / 30 min earlier).
// All plans of a day add up (a plan of one day never hides the times of a period: a feeding must not get lost); equal times are one feeding.
// A time is done when an entry carries it (study_entries.slot 'YYYY-MM-DD HH:MM', set by «Podane») or a feeding without a slot was given within
// 45 minutes of it (it counts for the nearest time only). The Edge Function notify repeats these rules (studySlots) and sends the reminders.
//   • «Teraz»: a card for every time of today that has come (or comes within 30 min) and is not done, and one for the next time;
//   • the study card: today's times + the list of plans; form st.rsp.
// Loads after research.js.
D.rsp = [];
LOAD.study_plans = rsLoad('study_plans', 'rsp', 'created_at');
const RSP_NEAR = 45 * 60000, RSP_SOON = 30 * 60000;
const rspOf = id => D.rsp.filter(x => x.study_id === id).sort((a, b) => (a.day_from < b.day_from ? -1 : a.day_from > b.day_from ? 1 : 0));
const rspAt = (day, t) => new Date(day + 'T' + t).getTime();
// the planned portion of a plan at one of its times
const rspAmount = (x, t) => { const v = x.amounts ? x.amounts[x.times.indexOf(t)] : x.amount; return v == null ? null : Number(v); };
// what a day's plan says as a whole, for the grey frame on the chart (owner, 26.12.2026): {n, q, parts} or null. Unlike rspSlots — also for past
// days and a finished study, and with the times that were already behind when the plan was written
function rspPlanDay(p, day) {
  const s = rsBy(p.study_id), M = new Map(); if (!s || day < p.day1 || (s.status === 'done' && day > (s.ended || day))) return null;
  for (const x of rspOf(s.id)) if ((!x.participant_id || x.participant_id === p.id) && day >= x.day_from && (!x.day_to || day <= x.day_to)) for (const t of x.times) { const q = rspAmount(x, t); M.set(t, q ?? M.get(t) ?? null); }
  if (!M.size) return null; const parts = [...M].sort((a, b) => a[0] < b[0] ? -1 : 1).map(x => x[1]).filter(q => q != null);
  return {n: M.size, q: parts.length ? parts.reduce((a, b) => a + b, 0) : null, parts};
}
// the feeding times of one participant on a day: [{t, at, food, amount, done}]
function rspSlots(p, day) {
  const s = rsBy(p.study_id), a = anById(p.animal_id), M = new Map(); if (!s || s.status === 'done' || !a || a.status === 'out') return [];
  for (const x of rspOf(s.id)) {
    if ((x.participant_id && x.participant_id !== p.id) || day < x.day_from || (x.day_to && day > x.day_to)) continue;
    for (const t of x.times) { const at = rspAt(day, t); if (at + 60000 <= new Date(x.created_at).getTime()) continue; // earlier than the plan itself
      const o = M.get(t) || {t, at, food: null, amount: null, done: false}; if (x.food_id) o.food = x.food_id; const q = rspAmount(x, t); if (q != null) o.amount = q; M.set(t, o); }
  }
  const out = [...M.values()].sort((a, b) => a.at - b.at); if (!out.length) return out;
  for (const e of D.rse) { if (e.participant_id !== p.id || e.given == null) continue;
    if (e.slot) { const o = e.slot.slice(0, 10) === day && M.get(e.slot.slice(11)); if (o) o.done = true; continue; }
    const at = rsT(e), o = out.reduce((b, x) => Math.abs(x.at - at) < Math.abs(b.at - at) ? x : b); if (Math.abs(o.at - at) <= RSP_NEAR) o.done = true; }
  return out;
}
// today's open times of all studies, animals of one study fed at the same time together
function rspToday() {
  const G = new Map(), day = ymd(Date.now());
  for (const p of D.rsa) for (const o of rspSlots(p, day)) { if (o.done) continue; const k = p.study_id + '|' + o.t; if (!G.has(k)) G.set(k, {k, sid: p.study_id, t: o.t, at: o.at, list: []}); G.get(k).list.push({p, o}); }
  return [...G.values()].sort((a, b) => a.at - b.at);
}
const rspPortion = (s, o) => { const f = D.rsf.find(x => x.id === o.food); return [o.amount != null ? rsQ(s, o.amount) : '', f ? f.name : ''].filter(Boolean).join(' · '); };
const rspAgo = ms => { const m = Math.max(0, Math.floor((Date.now() - ms) / 60000)), h = Math.floor(m / 60); return m < 1 ? L('teraz', 'сейчас', 'now') : L('minęło ', 'прошло ', 'late by ') + (h ? `${h} ${L('godz.', 'ч', 'h')} ` : '') + (m % 60 || !h ? `${m % 60} ${L('min', 'мин', 'min')}` : ''); };

/* ---------- «Teraz» ---------- */
const _taskCardsRsp = taskCards;
taskCards = function () {
  const T = _taskCardsRsp.apply(this, arguments); if (!rsOn) return T;
  const all = rspToday(), now = Date.now(), due = all.filter(g => g.at <= now + RSP_SOON), next = new Map(); for (const g of all) if (g.at > now + RSP_SOON && !next.has(g.sid)) next.set(g.sid, g);
  const card = (g, need) => { const s = rsBy(g.sid), one = g.list.length === 1 ? anById(g.list[0].p.animal_id) : null, por = [...new Set(g.list.map(x => rspPortion(s, x.o)).filter(Boolean))], late = g.at < now - 5 * 60000;
    return {id: 'rs' + g.k, g: 'keep', i: 'bowl', a: one, who: g.list.map(x => rsPName(x.p)).join(', '), what: L('Karmienie o ', 'Кормление в ', 'Feeding at ') + g.t, meta: [...por, s.name].join(' · '), need,
      when: need ? (g.at > now ? L('zaraz', 'скоро', 'soon') : esc(rspAgo(g.at))) : g.t, rsLate: need && late,
      actions: need ? `<div class="acts"><button class="bl-btn solid grow" data-rsp="give" data-v="${esc(g.k)}">${ic('check', 18, 2.4)}${L('Podane', 'Покормлено', 'Fed')}</button><button class="bl-btn icon" data-rs="open" data-v="${s.id}" aria-label="${L('Otwórz badanie', 'Открыть исследование', 'Open the study')}">${ic('flask', 18)}</button></div>` : ''}; };
  return due.map(g => card(g, true)).concat(T, [...next.values()].map(g => card(g, false)));
};
const _taskHTMLRsp = taskHTML;
taskHTML = function (x) { const h = _taskHTMLRsp.apply(this, arguments); return x.rsLate ? h.replace('class="when"', 'class="when rslate"') : h; };
// the list follows the clock while «Teraz» or the study is open and nothing is being typed
let rspSeen = '';
setInterval(() => {
  if (!rsOn || !D.rsp.length || document.hidden || !['now', 'rscard'].includes(st.scr) || st.rsf || st.rse || st.rsp || st.cf || st.add || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) return;
  const k = Math.floor(Date.now() / 60000) + '|' + rspToday().filter(g => g.at <= Date.now() + RSP_SOON).map(g => g.k).join(); if (k !== rspSeen) { const first = !rspSeen; rspSeen = k; if (!first && k.split('|')[1] !== '') render(); }
}, 20000);

/* ---------- the study card ---------- */
const rspDays = x => x.day_to === x.day_from ? fDay(rsMs(x.day_from)) : x.day_to ? `${fDate(rsMs(x.day_from))} – ${fDate(rsMs(x.day_to))}` : L('od ', 'с ', 'from ') + fDay(rsMs(x.day_from)) + L(' do końca badania', ' до конца исследования', ' until the study ends');
function rspSection(s, p) {
  const all = rspOf(s.id).filter(x => !x.participant_id || !p || x.participant_id === p.id), today = ymd(Date.now()), live = all.filter(x => !x.day_to || x.day_to >= today), old = all.filter(x => x.day_to && x.day_to < today), w = canWrite() && s.status !== 'done';
  if (!all.length && !w) return '';
  const sl = p ? rspSlots(p, today) : [], now = Date.now();
  const row = x => { const over = x.day_to && x.day_to < today, names = x.remind.filter(id => D.prof.has(id)).map(id => id === me ? L('Ja', 'Я', 'Me') : nameOf(id)), sum = x.times.map(t => rspAmount(x, t)).filter(q => q != null), por = [`${x.times.length}×`, sum.length ? `${L('na dobę', 'за сутки', 'per day')} ${rsQ(s, sum.reduce((a, b) => a + b, 0))}` : '', rspPortion(s, {food: x.food_id, amount: null})].filter(Boolean).join(' · ');
    return `<button class="rspl${over ? ' over' : ''}" ${w ? `data-rsp="edit" data-v="${x.id}"` : 'disabled'}><span><b>${x.times.map(t => { const q = rspAmount(x, t); return `<i>${t}${q == null ? '' : ` <em>${esc(rsQ(s, q))}</em>`}</i>`; }).join('')}</b><small>${esc(rspDays(x))}${rsParts(s.id).length > 1 ? ' · ' + (x.participant_id ? esc(rsPName(rsPart(x.participant_id) || {})) : L('wszystkie zwierzęta', 'все животные', 'all animals')) : ''}</small>${por ? `<small>${esc(por)}</small>` : ''}<small class="rsbell">${ic('bell', 13)}${names.length ? esc(names.join(', ')) + (x.lead ? ` · ${x.lead} ${L('min wcześniej', 'мин заранее', 'min earlier')}` : '') : L('bez przypomnienia', 'без напоминания', 'no reminder')}</small></span>${w ? ic('pen', 15) : ''}</button>`; };
  return rsSec('plan', L('Plan karmienia', 'Расписание кормления', 'Feeding schedule'), `${rsShut('plan') && sl.length ? `<em class="wcsum">${sl.filter(o => o.done).length}/${sl.length}</em>` : ''}${w ? `<button class="secadd" data-rsp="new" data-v="${s.id}">${ic('plus', 15)}${L('Ustaw godziny', 'Указать время', 'Set times')}</button>` : ''}`, `${all.length ? `<section class="rsplan">${sl.length ? `<div class="rsslots"><span>${L('Dziś', 'Сегодня', 'Today')}</span>${sl.map(o => `<i class="${o.done ? 'ok' : o.at <= now ? 'due' : ''}">${o.done ? ic('check', 12, 3) : ''}${o.t}</i>`).join('')}</div>` : ''}${live.concat(old.slice(-3).reverse()).map(row).join('')}</section>` : `<p class="empty">${L('Ustaw godziny na jeden dzień albo okres, a przypomnienie przyjdzie o czasie', 'Укажи время на один день или период, и напоминание придёт вовремя', 'Set the times for a day or a period to get reminders')}</p>`}`);
}

// Pick a schedule only when more than one applies to this participant.
// A copy starts as an unsaved single day, with independent portions and reminders.
const rspSources = (s,p) => rspOf(s.id).filter(x => !x.participant_id || x.participant_id === p.id);
function rspCandidates(s,p,action) {
  const today = ymd(Date.now()), all = rspSources(s,p);
  if (action !== 'tomorrow') return all.filter(x => !x.day_to || x.day_to >= today);
  const started = all.filter(x => x.day_from <= today);
  const current = started.filter(x => !x.day_to || x.day_to >= today);
  if (current.length) return current;
  const last = started.map(x => x.day_to).sort().pop();
  return started.filter(x => x.day_to === last);
}
function rspChoose(s,p,action) {
  const choices = rspCandidates(s,p,action), foods = rsFoods(s.id);
  if (!canWrite() || s.status === 'done') return '';
  const label = action === 'tomorrow' ? L('Co skopiować na jutro?', 'Что скопировать на завтра?', 'What should be copied to tomorrow?') :
    L('Wybierz plan', 'Выбери расписание', 'Choose a schedule');
  return `<div class="sec">${label}</div><div class="stack">${choices.map(x => {
    const food = foods.find(y => y.id === x.food_id);
    const times = x.times.map(t => [t, rsQ(s, rspAmount(x,t))].join(' ')).join(' · ');
    return `<button class="rspl" data-rsp="${action}" data-v="${x.id}"><span><b>${esc(rspDays(x))}</b><small>${esc([food?.name, times].filter(Boolean).join(' · '))}</small></span>${ic('chev',18)}</button>`;
  }).join('')}</div>`;
}
function rspShortcut(action, id) {
  const s = rsBy(st.rsId), p = s && rsCur(s);
  if (!p || s.status === 'done' || !canWrite()) return;
  const choices = rspCandidates(s,p,action);
  if (!id && choices.length > 1) return go({rsView:action});
  const x = id ? choices.find(row => row.id === id) : choices[0];
  if (!x && (id || action === 'tomorrow')) return render();
  rspOpen(s.id, x);
  const f = st.rsp;
  if (!x && rsParts(s.id).length > 1) f.part = p.id;
  if (action === 'tomorrow') {
    const day = ymd(rsMs(ymd(Date.now())) + DAY);
    Object.assign(f, {id:null, one:true, from:day, to:day, copy:true});
  }
  f.was = rspStamp(f);
  render();
  if (action === 'portion' && x) document.querySelector('.rssheet .rs-portion')?.scrollIntoView({block:'center'});
}

/* ---------- form ---------- */
const rspStamp = f => JSON.stringify([f.part, f.one, f.from, f.to, f.times, f.food, f.each, f.amount, f.each ? f.times.map(t => f.am[t]) : 0, [...f.who], f.lead]);
function rspOpen(sid, x) {
  const day = ymd(Date.now()), tx = v => v == null ? '' : String(v).replace('.', lang === 'en' ? '.' : ',');
  st.rsp = x ? {sid, id: x.id, part: x.participant_id || '', one: x.day_to === x.day_from, from: x.day_from, to: x.day_to || '', times: x.times.slice(), food: x.food_id || '', each: !!x.amounts, amount: tx(x.amount), am: Object.fromEntries(x.times.map(t => [t, tx(rspAmount(x, t))])), who: new Set(x.remind), lead: x.lead}
    : {sid, part: '', one: false, from: day, to: '', times: [], food: '', each: false, amount: '', am: {}, who: new Set([me]), lead: 0};
  st.rsp.was = rspStamp(st.rsp);
}
// times (owner, 25.12.2026: a proper picker, no typing): a tap on an hour adds HH:00 or takes that hour away; below, every chosen time is
// a field with the device's own clock for the minutes; «Inna godzina» — one more, e.g. two feedings in one hour
const rspClean = f => { f.times = [...new Set(f.times.filter(Boolean))].sort(); };
// v — an hour ('7': any time in it but :30) or its half ('07:30')
const rspIn = (t, v) => !!t && (String(v).includes(':') ? t === v : +t.slice(0, 2) === +v && t.slice(3) !== '30');
const rspHas = (f, v) => f.times.some(t => rspIn(t, v));
const rspHours = f => `<div class="rshours" role="group" aria-label="${L('Godziny', 'Часы', 'Hours')}">${Array.from({length: 24}, (_, h) => { const q = String(h).padStart(2, '0') + ':30'; return `<span><button data-rsp="hour" data-v="${h}" aria-pressed="${rspHas(f, h)}">${h}</button><button class="hf" data-rsp="hour" data-v="${q}" aria-pressed="${rspHas(f, q)}" aria-label="${q}">:30</button></span>`; }).join('')}</div>`;
const rspTimes = f => `<div class="rstimes">${f.times.map((t, i) => `<span class="rstm"><input type="time" id="rspt${i}" data-rspt="${i}" value="${t}" aria-label="${L('Godzina karmienia', 'Время кормления', 'Feeding time')} ${i + 1}"><button data-rsp="tdel" data-v="${i}" aria-label="${L('Usuń', 'Убрать', 'Remove')} ${t}">${ic('x', 14, 2.6)}</button></span>`).join('')}<button class="rstadd" data-rsp="tadd">${ic('plus', 15)}${L('Inna godzina', 'Другое время', 'Another time')}</button></div>`;
// one portion for all the times or its own for each; the sum of the day is counted as it is typed
const rspSum = (f, s) => { const T = f.times.filter(Boolean), Q = T.map(t => rsVal(f.each ? f.am[t] : f.amount)).filter(q => q != null && !Number.isNaN(q)); return Q.length ? `${L('Plan na dobę', 'План на сутки', 'Planned per day')}: ${T.length}× · ${rsQ(s, Q.reduce((a, b) => a + b, 0))}` : ''; };
function rspPortions(f, s) {
  const opt = `<i class="opt">${L('(opcjonalnie)', '(необязательно)', '(optional)')}</i>`, T = f.times.map((t, i) => [t, i]).filter(x => x[0]);
  return `<div class="bl-field"><span>${L('Porcja', 'Порция', 'Portion')}, ${s.unit} ${opt}</span><div class="bl-seg two"><button data-rsp="each" data-v="" aria-pressed="${!f.each}">${L('Taka sama', 'Одинаковая', 'The same')}</button><button data-rsp="each" data-v="1" aria-pressed="${f.each}">${L('Dla każdego karmienia', 'Для каждого своя', 'For each feeding')}</button></div>
  ${f.each ? (T.length ? `<div class="rsams">${T.map(([t, i]) => `<label><b data-rspl="${i}">${t}</b><input class="inp" id="rspa${i}" data-rspa="${i}" inputmode="decimal" value="${esc(f.am[t] || '')}" autocomplete="off"></label>`).join('')}</div>` : `<p class="tip">${L('Najpierw wybierz godziny', 'Сначала выбери время', 'Choose the times first')}</p>`)
    : `<input class="inp" id="rspam" data-rspin="amount" inputmode="decimal" value="${esc(f.amount)}" autocomplete="off" aria-label="${L('Porcja na jedno karmienie', 'Порция на одно кормление', 'Portion per feeding')}">`}</div>
  <p class="tip rssum">${esc(rspSum(f, s))}</p><p class="tip">${L('Na wykresie plan dnia to szara ramka', 'На графике план дня — серая рамка', 'On the chart the plan of a day is a grey frame')}</p>`;
}
function rspSheet() {
  const f = st.rsp, s = f && rsBy(f.sid); if (!s) return '';
  if (!(document.activeElement && document.activeElement.dataset && document.activeElement.dataset.rspt)) { const e = f.times.includes(''); rspClean(f); if (e && f.blank) f.times.push(''); }
  const P = rsParts(s.id), F = rsFoods(s.id), ppl = typeof ntfPeople === 'function' ? ntfPeople(s.department) : [], chip = (c, v, on, t) => `<button class="bl-chip phrase" data-rsp="${c}" data-v="${esc(v)}" aria-pressed="${on}">${t}</button>`;
  const date = (id, k, v, x = '') => `<input class="inp" type="date" id="${id}" data-rspin="${k}" value="${esc(v)}" ${x}>`, warn = f.who.has(me) && typeof ntfHere === 'function' && !ntfHere();
  return `<div class="scrim" data-rsp="close"></div><div class="bl-sheet full g-obs rssheet" role="dialog"><div class="grip"></div><div class="head"><h3>${ic('clock', 20)}${L('Godziny karmienia', 'Время кормления', 'Feeding times')}</h3><button class="bl-x" data-rsp="close" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 18)}</button></div><div class="shbody"><div class="formbody" data-noframe>
  ${f.copy ? `<p class="note">${L('Kopia planu. Sprawdź datę i porcje przed zapisem.', 'Копия плана. Проверь дату и порции перед сохранением.', 'Schedule copy. Check the date and portions before saving.')}</p>` : ''}
  ${P.length > 1 ? `<section class="arrcard">${fld(L('Kogo karmimy', 'Кого кормим', 'Whom to feed'), `<div class="bl-chips rschips">${chip('part', '', !f.part, L('Wszystkie', 'Всех', 'All'))}${P.map(p => chip('part', p.id, f.part === p.id, esc(rsPName(p)))).join('')}</div>`)}</section>` : ''}
  <section class="arrcard">${fld(L('Kiedy', 'Когда', 'When'), `<div class="bl-seg two"><button data-rsp="one" data-v="1" aria-pressed="${f.one}">${L('Jeden dzień', 'Один день', 'One day')}</button><button data-rsp="one" data-v="" aria-pressed="${!f.one}">${L('Okres', 'Период', 'Period')}</button></div>`)}
  ${f.one ? fld(L('Dzień', 'День', 'Day'), date('rspfrom', 'from', f.from)) : `<div class="frow">${fld(L('Od', 'С', 'From'), date('rspfrom', 'from', f.from))}${fld(L('Do', 'По', 'To'), date('rspto', 'to', f.to, `min="${esc(f.from)}"`))}</div><p class="tip">${L('Bez daty „Do” — aż do końca badania', 'Без даты «По» — до конца исследования', 'No “To” date: until the study ends')}</p>`}</section>
  <section class="arrcard"><div class="bl-field"><span>${L('Godziny', 'Время', 'Times')}</span>${rspHours(f)}</div>${rspTimes(f)}<p class="tip">${L('Dotknij godziny albo :30 obok niej. Inne minuty ustawisz, dotykając wybranej godziny poniżej.', 'Нажми час или :30 рядом с ним. Другие минуты можно поставить, нажав на выбранное время ниже.', 'Tap an hour or the :30 next to it. Tap a chosen time below for other minutes.')}</p></section>
  <section class="arrcard rs-portion">${F.length ? fld(`${L('Karma', 'Корм', 'Food')} <i class="opt">${L('(opcjonalnie)', '(необязательно)', '(optional)')}</i>`, `<div class="bl-chips rschips">${F.map(x => chip('food', x.id, f.food === x.id, esc(x.name))).join('')}</div>`) : ''}${rspPortions(f, s)}</section>
  <section class="arrcard">${fld(L('Komu przypomnieć', 'Кому напомнить', 'Remind whom'), `<div class="bl-chips">${chip('who', me, f.who.has(me), L('Ja', 'Я', 'Me'))}${ppl.map(p => chip('who', p.id, f.who.has(p.id), esc(nameOf(p.id)))).join('')}</div>`)}
  ${f.who.size ? fld(L('Przypomnienie', 'Напоминание', 'Reminder'), `<div class="bl-seg three">${[0, 15, 30].map(n => `<button data-rsp="lead" data-v="${n}" aria-pressed="${f.lead === n}">${n ? `${n} ${L('min przed', 'мин до', 'min before')}` : L('O czasie', 'Вовремя', 'On time')}</button>`).join('')}</div>`) : ''}
  ${warn ? `<div class="warnbox">${ic('bell', 18)}<span>${L('Na tym urządzeniu powiadomienia są wyłączone. Włącz je w „Więcej → Powiadomienia”, inaczej przypomnienie tu nie przyjdzie.', 'На этом устройстве уведомления выключены. Включи их в «Ещё → Уведомления», иначе напоминание сюда не придёт.', 'Notifications are off on this device. Turn them on in “More → Notifications”, or the reminder will not arrive here.')}</span></div>` : ''}</section>
  ${f.err ? `<p class="err" id="ferr" role="alert">${esc(f.err)}</p>` : ''}</div>
  <button class="bl-btn solid save wide" data-rsp="save" ${f.busy ? 'disabled' : ''}>${f.busy ? L('Zapisuję…', 'Сохраняю…', 'Saving…') : L('Zapisz', 'Сохранить', 'Save')}</button>
  ${f.id ? `<button class="bl-btn wide danger" data-rsp="del">${L('Usuń z planu', 'Удалить из расписания', 'Remove from the schedule')}</button>` : ''}</div></div>`;
}
async function rspSave() {
  const f = st.rsp, s = f && rsBy(f.sid); if (!s || f.busy || !canWrite()) return;
  const bad = m => { f.err = m; render(); }, am = rsVal(f.amount);
  f.blank = 0; rspClean(f);
  if (!f.times.length) return bad(L('Dodaj godzinę karmienia', 'Добавь время кормления', 'Add a feeding time'));
  if (f.times.length > 24) return bad(L('Najwyżej 24 godziny w jednym planie', 'Не больше 24 времён в одном расписании', 'At most 24 times in one schedule'));
  if (!f.from) return bad(L('Podaj dzień', 'Укажи день', 'Enter the day'));
  if (!f.one && f.to && f.to < f.from) return bad(L('Data „Do” jest wcześniejsza niż „Od”', 'Дата «По» раньше даты «С»', 'The “To” date is before “From”'));
  const ams = f.each ? f.times.map(t => rsVal(f.am[t])) : [], any = ams.some(q => q != null);
  if (!f.each && (Number.isNaN(am) || am > 100000)) return bad(L('Sprawdź porcję', 'Проверь порцию', 'Check the portion'));
  const wrong = any ? ams.findIndex(q => q == null || Number.isNaN(q) || q > 100000) : -1; if (wrong >= 0) return bad(`${f.times[wrong]} · ` + L('sprawdź porcję', 'проверь порцию', 'check the portion'));
  const old = f.id && D.rsp.find(x => x.id === f.id), row = {participant_id: f.part || null, day_from: f.from, day_to: f.one ? f.from : f.to || null, times: f.times, food_id: f.food || null, amount: f.each ? null : am, amounts: any ? ams : null, remind: [...f.who], lead: f.lead};
  if (!f.id && row.day_to && row.day_to < ymd(Date.now())) return bad(L('Ten termin już minął', 'Этот срок уже прошёл', 'This date has passed'));
  if (f.copy && rspOf(s.id).some(x => (!x.participant_id || !row.participant_id || x.participant_id === row.participant_id) &&
    (!x.day_to || x.day_to >= row.day_from) && (!row.day_to || row.day_to >= x.day_from) && x.times.some(t => row.times.includes(t)))) {
    return bad(L('Te godziny są już w planie. Zmień godziny lub edytuj istniejący plan.', 'Это время уже есть в расписании. Измени время или отредактируй действующий план.', 'These times are already scheduled. Change the times or edit the existing plan.'));
  }
  f.busy = 1; f.err = ''; render();
  try {
    // a plan that is already running keeps its past days (the grey frames of those days): it ends yesterday and the changed one goes on from today
    const today = ymd(Date.now()), prev = ymd(rsMs(today) - DAY), same = old && ['participant_id', 'times', 'amount', 'amounts'].every(k => JSON.stringify(old[k] ?? null) === JSON.stringify(row[k] ?? null)) && row.day_from <= old.day_from;
    if (old && !same && old.day_from < today && (!old.day_to || old.day_to >= today) && (!row.day_to || row.day_to >= today)) {
      if (row.day_from < today) row.day_from = today;
      if (!f.nid) { const id = uuid(); rsPut('rsp', must(await sb.from('study_plans').insert({id, study_id: s.id, department: s.department, created_by: me, created_at: old.created_at, ...row}).select().single())); f.nid = id; }
      rsPut('rsp', must(await sb.from('study_plans').update({day_to: prev}).eq('id', old.id).select().single()));
    } else rsPut('rsp', old ? must(await sb.from('study_plans').update(row).eq('id', f.id).select().single()) : must(await sb.from('study_plans').insert({id: uuid(), study_id: s.id, department: s.department, created_by: me, ...row}).select().single()));
    st.rsp = null; toast(L('Zapisano', 'Сохранено', 'Saved'));
  } catch (x) { f.busy = 0; f.err = errText(x); }
  render();
}
async function rspClose() {
  const f = st.rsp; if (!f || f.busy) return;
  if (rspStamp(f) !== f.was && !await askConfirm(L('Odrzucić zmiany?', 'Отменить изменения?', 'Discard changes?'), L('Wpisane dane nie zostaną zapisane.', 'Введённое не сохранится.', 'What you entered will not be saved.'), L('Odrzuć', 'Отменить', 'Discard'), true)) return render();
  st.rsp = null; render();
}
addEventListener('DOMContentLoaded', () => {
  const _go = go; go = function (o) { if (o && o.scr) st.rsp = null; return _go(o); };
  const _scr = currentScreen; currentScreen = function () { return _scr() + rspSheet(); };
  if (typeof ntfOpen === 'function') { const _o = ntfOpen; ntfOpen = function (k, id) { if (k !== 'rs') return _o.apply(this, arguments); if (rsBy(id)) { st.rsAni = null; go({scr: 'rscard', rsId: id}); } else go({scr: 'now'}); }; }
});
addEventListener('popstate', e => { if (st.cf || !st.rsp) return; e.stopImmediatePropagation(); history.pushState({v2: 1, nav: navOf()}, ''); rspClose(); }, true);
document.addEventListener('input', e => { const k = e.target.dataset && e.target.dataset.rspin; if (!k || !st.rsp) return; st.rsp[k] = e.target.value; if (k === 'from') later(render); });
document.addEventListener('input', e => { // portions: the day's sum follows
  const d = e.target.dataset || {}, f = st.rsp; if (!f || (d.rspa == null && d.rspin !== 'amount' && d.rspt == null)) return; if (d.rspa != null) f.am[f.times[d.rspa]] = e.target.value;
  Promise.resolve().then(() => { const x = document.querySelector('.rssum'), s = rsBy(f.sid); if (x && s) x.textContent = rspSum(f, s); });
});
// the clock writes into the form without redrawing it (the field keeps the focus); only the marks on the hours follow
document.addEventListener('input', e => { const i = e.target.dataset && e.target.dataset.rspt, f = st.rsp; if (i == null || !f) return; const was = f.times[i], t = e.target.value; f.times[i] = t; if (t && t !== was && !f.am[t]) f.am[t] = f.am[was] || ''; const lb = document.querySelector(`[data-rspl="${i}"]`); if (lb) lb.textContent = t || '—'; document.querySelectorAll('.rshours [data-v]').forEach(b => b.setAttribute('aria-pressed', rspHas(f, b.dataset.v))); });
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-rsp]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
  const c = b.dataset.rsp, v = b.dataset.v, f = st.rsp; if (c === 'close') return rspClose(); if (!canWrite()) return;
  if (['change','portion','tomorrow'].includes(c)) return rspShortcut(c,v);
  if (c === 'give') { const g = rspToday().find(x => x.k === v); if (!g) return render(); rsOpenEntry(g.sid, null, null, g); return render(); }
  if (c === 'new') { store.set(rsShutKey('plan'), '1'); rspOpen(v); return render(); }
  if (c === 'edit') { const x = D.rsp.find(y => y.id === v); if (x) rspOpen(x.study_id, x); return render(); }
  if (!f || f.busy) return; f.err = '';
  if (c === 'part') f.part = v; else if (c === 'one') f.one = !!v; else if (c === 'food') f.food = f.food === v ? '' : v; else if (c === 'lead') f.lead = +v;
  else if (c === 'who') f.who.has(v) ? f.who.delete(v) : f.who.add(v);
  else if (c === 'each') { f.each = !!v; if (f.each) for (const t of f.times) if (t && !f.am[t]) f.am[t] = f.amount; }
  else if (c === 'hour') { f.blank = 0; if (rspHas(f, v)) f.times = f.times.filter(t => !rspIn(t, v)); else f.times.push(v.includes(':') ? v : v.padStart(2, '0') + ':00'); }
  else if (c === 'tdel') { if (!f.times[v]) f.blank = 0; f.times.splice(v, 1); }
  else if (c === 'tadd') { rspClean(f); f.times.push(''); f.blank = 1; if (document.activeElement) document.activeElement.blur(); render(); const i = document.getElementById('rspt' + (f.times.length - 1)); if (i) { i.focus(); try { i.showPicker(); } catch (x) { /* the field is focused anyway */ } } return; }
  else if (c === 'save') return rspSave();
  else if (c === 'del') {
    const x = D.rsp.find(y => y.id === f.id), today = ymd(Date.now()), run = x && x.day_from < today && (!x.day_to || x.day_to >= today); // a running plan ends yesterday: its past days stay on the chart
    if (!await askConfirm(L('Usunąć te godziny z planu?', 'Удалить это время из расписания?', 'Remove these times from the schedule?'), run ? L('Od dziś przypomnienia nie przyjdą. Plan minionych dni zostanie na wykresie.', 'С сегодняшнего дня напоминаний не будет. План прошедших дней останется на графике.', 'No reminders from today. The plan of past days stays on the chart.') : L('Zniknie też z wykresu. Zapisane karmienia zostaną.', 'Исчезнет и с графика. Записанные кормления останутся.', 'It goes from the chart too. Saved feedings stay.'), L('Usuń', 'Удалить', 'Delete'), true)) return render();
    try {
      if (run) rsPut('rsp', must(await sb.from('study_plans').update({day_to: ymd(rsMs(today) - DAY)}).eq('id', f.id).select().single())); else { must(await sb.from('study_plans').delete().eq('id', f.id)); D.rsp = D.rsp.filter(y => y.id !== f.id); }
      st.rsp = null; toast(L('Usunięto', 'Удалено', 'Deleted'));
    } catch (x) { f.err = errText(x); } }
  render();
}, true);
document.head.insertAdjacentHTML('beforeend', `<style>
.rsplan{border-radius:var(--radius-card);background:var(--card);box-shadow:var(--shadow-card);overflow:hidden}
.rsslots{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:12px 14px;background:var(--bg)}.rsslots>span{margin-right:4px;font:700 12.5px/1.2 var(--font-text);color:var(--muted)}.rsslots i{display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border-radius:999px;background:var(--card);font:700 13px/1.2 var(--font-text);font-style:normal;font-variant-numeric:tabular-nums}.rsslots i.ok{background:var(--keep-soft);color:var(--keep)}.rsslots i.due{background:var(--health-soft);color:var(--health)}
.rspl{display:flex;align-items:center;gap:10px;width:100%;padding:11px 14px;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);text-align:left;cursor:pointer}.rspl:first-child{border-top:0}.rspl:disabled{cursor:default}.rspl>span{flex:1;min-width:0}.rspl b{display:block;font:700 15px/1.35 var(--font-text);font-variant-numeric:tabular-nums}.rspl small{display:block;margin-top:2px;font:500 12.5px/1.35 var(--font-text);color:var(--muted)}.rspl .rsbell{display:flex;align-items:center;gap:5px}.rspl>.bl-ico{color:var(--muted)}
.rshours{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.rshours span{display:grid;grid-template-columns:1.15fr 1fr}.rshours button.hf{border-left:0;border-radius:0 11px 11px 0;font-size:13px;font-weight:600;color:var(--ink-2)}.rshours button{min-width:0;min-height:44px;padding:0;border:1px solid var(--line);border-radius:11px 0 0 11px;background:var(--card);color:var(--ink);font:700 16px/1 var(--font-text);font-variant-numeric:tabular-nums;cursor:pointer}.rshours button[aria-pressed=true],.rshours button.hf[aria-pressed=true]{border-color:var(--g);background:var(--g);color:var(--on-group)}
.rsams{display:grid;grid-template-columns:repeat(auto-fill,minmax(132px,1fr));gap:8px}.rsams label{display:flex;align-items:center;gap:8px}.rsams b{flex:none;width:46px;font:700 15px/1 var(--font-text);font-variant-numeric:tabular-nums}.rsams .inp{min-width:0;padding:0 10px}.rssum{font-weight:700;color:var(--ink)}.rssum:empty{display:none}
.rspl b i{display:inline-block;margin-right:12px;font-style:normal;white-space:nowrap}.rspl b em{font:600 13px/1 var(--font-text);font-style:normal;color:var(--muted)}.rspl.over{opacity:.6}
.rstimes{display:flex;flex-wrap:wrap;gap:8px}.rstm{display:inline-flex;align-items:center;border:1.5px solid var(--g);border-radius:12px;background:var(--card);overflow:hidden}.rstm input{min-height:44px;padding:0 0 0 12px;border:0;background:none;color:var(--ink);font:700 17px/1 var(--font-text);font-variant-numeric:tabular-nums;cursor:pointer}.rstm button{width:40px;min-height:44px;display:grid;place-items:center;border:0;background:none;color:var(--muted);cursor:pointer}.rstadd{display:inline-flex;align-items:center;gap:6px;min-height:46px;padding:0 14px;border:1.5px dashed var(--ctl-line);border-radius:12px;background:none;color:var(--ink);font:700 14px/1 var(--font-text);cursor:pointer}
@media (max-width:350px){.rshours{grid-template-columns:repeat(3,minmax(0,1fr))}}@media (min-width:700px){.rshours{grid-template-columns:repeat(6,minmax(0,1fr))}}.bl-task .when.rslate{color:var(--health)}
</style>`);
