// euth.js — «Wniosek o eutanazję» (owner, 20.12.2026). A button after «Nowe zlecenie» in «Co zapisać? → Zdrowie».
// The form: «Powód» (required, anyone can write it — the record's note), «Planowany dzień» (today / tomorrow / a date → f.day 'YYYY-MM-DD'),
// «Kogo powiadomić» (notify.js: daily task reminders for me and the chosen colleagues at the chosen hour), photos / documents.
// Until it is done or cancelled the request is in «Teraz» every day (from the day it was filed — overdue when its day has passed):
//   «Wykonano» opens «Wyjście ze stanu» with «Eutanazja» chosen (f.euth = the request id): saving it records the departure and the card goes out;
//   «Przenieś na jutro» — record euth_x {of, act: 'move', to: tomorrow}; «Anuluj» — euth_x {of, act: 'cancel'} after a question;
//   «Drukuj wniosek» — a window for the printing person's comment, then the document (report.js preview → print / PDF): see euDoc.
// The request also counts as done once the animal has any departure after it (or its card is out).
// Loads after course.js, notify.js and plans.js, before main.js. The notify Edge Function knows the same rules (kind 'euth').
BirdLog.icons.euthdoc = BirdLog.icons.euthdoc || '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M7.5 17c1.5-2.2 2.5-2.2 3.2 0s1.8 2.2 3.3 0"/>';
KINDS.euth = ['health', 'euthdoc', () => L('Wniosek o eutanazję', 'Заявка на эвтаназию', 'Euthanasia request')];
KINDS.euth_x = ['health', 'euthdoc', () => L('Wniosek o eutanazję — zmiana', 'Заявка на эвтаназию — изменение', 'Euthanasia request — change')];
if (typeof KW_SYN === 'object') KW_SYN['k:euth'] = 'eutanazja uspienie uspic wniosek decyzja';
if (!WHAT.health.includes('euth')) WHAT.health.splice(WHAT.health.indexOf('tstart') + 1, 0, 'euth');

const euDay = n => ymd(today0() + n * DAY + DAY / 2);
const euXs = r => D.rec.filter(x => x.k === 'euth_x' && x.f.of === r.id).sort((a, b) => a.at - b.at);
const euDayOf = r => { const mv = euXs(r).filter(x => x.f.act === 'move' && x.f.to).pop(); return (mv && mv.f.to) || r.f.day || ymd(r.at); };
const euMs = d => { const [y, m, dd] = String(d).split('-').map(Number); return new Date(y, m - 1, dd).getTime(); };
const euCancel = r => euXs(r).find(x => x.f.act === 'cancel');
const euLeave = r => D.rec.find(x => x.k === 'leave' && (x.f.euth === r.id || (key(x.bird) === key(r.bird) && x.at >= r.at)));
function euState(r) {
  const c = euCancel(r); if (c) return {s: 'cancel', x: c};
  const l = euLeave(r), a = anByName(r.bird); if (l || (a && a.status === 'out')) return {s: 'done', x: l};
  const day = euMs(euDayOf(r)), t0 = today0();
  return {s: 'open', day, late: day < t0, today: day === t0};
}
const euOpen = () => D.rec.filter(r => r.k === 'euth' && euState(r).s === 'open').sort((a, b) => euMs(euDayOf(a)) - euMs(euDayOf(b)));
const euWhen = s => s.late ? L('Termin minął', 'Срок просрочен', 'Overdue') : s.today ? L('dziś', 'сегодня', 'today') : s.day === today0() + DAY ? L('jutro', 'завтра', 'tomorrow') : fDay(s.day);
const euStateLine = r => { const s = euState(r);
  return s.s === 'cancel' ? L('Anulowany ', 'Отменена ', 'Cancelled ') + fDay(s.x.at) + ' · ' + nameOf(s.x.by)
    : s.s === 'done' ? L('Wykonano', 'Выполнено', 'Done') + (s.x ? ' ' + fDay(s.x.at) : '')
    : L('Planowany dzień: ', 'Запланированный день: ', 'Planned day: ') + fDay(s.day) + (s.late ? ' · ' + L('termin minął', 'срок просрочен', 'overdue') : ''); };
const euActs = r => canWrite() ? `<div class="euacts"><button class="bl-btn solid" data-eudone="${esc(r.id)}">${ic('check', 17, 2.4)}${L('Wykonano', 'Выполнено', 'Done')}</button>`
  + `<button class="bl-btn" data-eumove="${esc(r.id)}">${ic('clock', 17)}${L('Przenieś na jutro', 'Перенести на завтра', 'Move to tomorrow')}</button>`
  + `<button class="bl-btn danger" data-eucancel="${esc(r.id)}">${ic('x', 17)}${L('Anuluj', 'Отменить', 'Cancel')}</button>`
  + `<button class="bl-btn" data-euprint="${esc(r.id)}">${ic('pdf', 17)}${L('Drukuj wniosek', 'Печать заявки', 'Print the request')}</button></div>` : '';

/* ---------- the form ---------- */
function euForm() {
  const f = F(), v = f.fv.day && f.fv.day > euDay(1) ? f.fv.day : '', d = f.fv.day || euDay(0);
  const chip = (n, t) => `<button type="button" class="bl-chip phrase" data-euday="${n}" aria-pressed="${d === euDay(n)}">${t}</button>`;
  const nt = typeof ntfFormBlock === 'function' ? ntfFormBlock() : '';
  return `<div class="formbody">${targetChip(!!f.edit)}
  <label class="bl-field"><span>${L('Powód (obowiązkowo)', 'Причина (обязательно)', 'Reason (required)')}</span>${area('note', f.note, L('Dlaczego wnioskujemy o eutanazję…', 'Почему просим об эвтаназии…', 'Why we request euthanasia…'), 3)}</label>
  ${fld(L('Planowany dzień', 'Запланированный день', 'Planned day'), `<div class="bl-chips eufrom">${chip(0, L('Dziś', 'Сегодня', 'Today'))}${chip(1, L('Jutro', 'Завтра', 'Tomorrow'))}`
    + `<input type="date" class="inp eudate${v ? ' on' : ''}" data-eudate="1" min="${euDay(0)}" value="${esc(v)}" aria-label="${L('Inna data', 'Другая дата', 'Another date')}"></div>`)}
  ${nt && !f.edit ? fld(L('Kogo powiadomić', 'Кого оповещать', 'Who to notify'), nt + `<p class="tip">${L('Codziennie, aż do wykonania lub anulowania', 'Каждый день, пока не выполнено или не отменено', 'Every day until done or cancelled')}</p>`) : ''}
  <div class="bl-field"><span>${L('Złożono', 'Подана', 'Filed')}</span>${whenPhoto()}</div></div>${saveBtn(f.edit ? '' : L('Złóż wniosek', 'Подать заявку', 'File the request'))}`;
}
const _genericFormEu = genericForm;
genericForm = function () { const f = F(); return f && f.kind === 'euth' ? euForm() : _genericFormEu.apply(this, arguments); };
const _saveFormEu = saveForm;
saveForm = function () {
  const f = F();
  if (f && f.kind === 'euth') {
    if (!String(f.note || '').trim()) { f.err = L('Wpisz powód', 'Впиши причину', 'Enter the reason'); return render(); }
    if (!f.edit && !f.fv.day) f.fv.day = euDay(0);
  }
  return _saveFormEu.apply(this, arguments);
};

/* ---------- «Teraz» ---------- */
const _taskCardsEu = taskCards;
taskCards = function () {
  const T = euOpen().map(r => { const a = anByName(r.bird), s = euState(r);
    return {id: 'u' + r.id, g: 'health', i: 'euthdoc', a, bird: r.bird, sp: r.sp, euth: r, late: s.late, need: true,
      what: kName('euth') + ' · ' + fDay(s.day), meta: L('Powód: ', 'Причина: ', 'Reason: ') + r.note, meta2: L('złożył(a) ', 'подал(а) ', 'filed by ') + nameOf(r.by) + ' · ' + fDay(r.at),
      when: euWhen(s), actions: euActs(r)}; });
  return T.concat(_taskCardsEu.apply(this, arguments));
};
const _taskHTMLEu = taskHTML;
taskHTML = function (x) {
  let h = _taskHTMLEu(x); if (!x.euth) return h;
  h = h.replace('class="bl-task ', `class="bl-task plt eut${x.late ? ' plate' : ''} `);
  if (x.meta2) { const i = h.indexOf('<span class="meta">'), j = i < 0 ? -1 : h.indexOf('</span>', i); if (j >= 0) h = h.slice(0, j + 7) + `<span class="meta">${esc(x.meta2)}</span>` + h.slice(j + 7); }
  return h;
};

/* ---------- the record ---------- */
const _recDetailsEu = recDetails;
recDetails = function (r) {
  const out = _recDetailsEu.apply(this, arguments);
  if (r && r.k === 'euth') out.push([L('Status', 'Статус', 'Status'), euStateLine(r)]);
  if (r && r.k === 'euth_x') out.push([L('Zmiana', 'Изменение', 'Change'), r.f.act === 'cancel' ? L('anulowano', 'отменено', 'cancelled') : L('przeniesiono na ', 'перенесено на ', 'moved to ') + fDay(euMs(r.f.to))]);
  if (r && r.k === 'leave' && r.f.euth) out.push([L('Wniosek', 'Заявка', 'Request'), kName('euth')]);
  return out;
};
const _recCardEu = recCard;
recCard = function () {
  const h = _recCardEu.apply(this, arguments), r = D.rec.find(x => x.id === st.rec); if (!r || r.k !== 'euth') return h;
  const s = euState(r), box = `<div class="eubox${s.late ? ' late' : ''}"><b>${esc(euStateLine(r))}</b>${s.s === 'open' ? euActs(r) : canWrite() ? `<div class="euacts"><button class="bl-btn" data-euprint="${esc(r.id)}">${ic('pdf', 17)}${L('Drukuj wniosek', 'Печать заявки', 'Print the request')}</button></div>` : ''}</div>`;
  const i = h.indexOf('<div class="scroll">'); if (i < 0) return h;
  const j = h.indexOf('>', i) + 1; return h.slice(0, j) + box + h.slice(j);
};

/* ---------- printing ---------- */
// who files it — for the printed letter (owner, 21.12.2026): my own staff card by default, another colleague's, or typed by hand;
// first name, last name and unit come from the staff card (profiles.first_name / last_name / unit, migration 20261221_profile_names) and stay editable
const euWho = id => { const p = D.prof.get(id) || {}; return {who: id, fn: p.first_name || (p.last_name ? '' : p.display_name || ''), ln: p.last_name || '', unit: p.unit || ''}; };
function euSheet() {
  const p = st.eup; if (!p) return ''; const r = D.rec.find(x => x.id === p.id); if (!r) return '';
  const opts = staffList().map(x => [x.id, (x.id === me ? L('Ja · ', 'Я · ', 'Me · ') : '') + (x.display_name || x.login)]).concat([['_', L('Inna osoba — wpisz ręcznie', 'Другой человек — вписать вручную', 'Someone else — type it')]]);
  const inp = (k, t, ph) => `<label class="bl-field"><span>${t}</span><input class="inp" data-eupf="${k}" value="${esc(p[k] || '')}" placeholder="${esc(ph || '')}" autocomplete="off"></label>`;
  return `<div class="scrim" data-euclose="1"></div><div class="bl-sheet eush"><div class="grip"></div><div class="head"><h3>${ic('pdf', 20)}${L('Drukuj wniosek', 'Печать заявки', 'Print the request')}</h3><button class="bl-x" data-euclose="1">${ic('x', 18)}</button></div>
  <p class="tip">${esc(kName('euth'))} · ${esc(r.f.place || (suffix(anByName(r.bird)) || r.bird))}</p>
  <div class="bl-field"><span>${L('Wnioskujący', 'Заявитель', 'Requested by')}</span><div class="bl-sel"><select class="inp" data-eupwho="1">${opts.map(([v, t]) => `<option value="${esc(v)}" ${p.who === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
  <div class="frow">${inp('fn', L('Imię', 'Имя', 'First name'))}${inp('ln', L('Nazwisko', 'Фамилия', 'Last name'))}</div>
  ${inp('unit', L('Dział / stanowisko', 'Отдел / должность', 'Unit / position'), L('np. Kierownik Działu Rehabilitacji', 'напр. Kierownik Działu Rehabilitacji', 'e.g. Kierownik Działu Rehabilitacji'))}
  <label class="bl-field"><span>${L('Komentarz osoby drukującej (opcjonalnie)', 'Комментарий печатающего (необязательно)', 'Comment of the person printing (optional)')}</span><div class="bl-text"><textarea id="euc" data-eupf="c" rows="4" placeholder="${L('Np. stan na dziś, uwagi lekarza…', 'Напр. состояние на сегодня, замечания врача…', 'E.g. the state today, the vet’s remarks…')}">${esc(p.c || '')}</textarea></div></label>
  <button class="bl-btn solid wide" data-eugo="1" style="background:var(--fab);color:var(--on-fab)">${ic('pdf', 17)}${L('Dalej — podgląd do druku', 'Далее — просмотр для печати', 'Next — print preview')}</button></div>`;
}
// The printed request (owner, 21.12.2026), three parts, each from a new page:
//   1. the letter as the zoo writes it by hand — sender (who filed it, department, the zoo), «Warszawa, <date> r.», title, «Proszę o
//      przeprowadzenie eutanazji zwierzęcia przebywającego w <department>: <species> (<Latin>) zarejestrowanego pod nr <KW / ZIMS> z <arrival> r.»,
//      the reason, the printing person's comment, the closing sentence, signature lines;
//   2. the animal card (anprint.js anDoc without the journal);
//   3. events and observations of the last 60 days (course.js crsDoc: course marks, condition, weight, treatment, events).
const EU_ORG = ['Miejski Ogród Zoologiczny', 'im. Antoniny i Jana Żabińskich', 'w Warszawie'], EU_CITY = 'Warszawa';
const EU_MON = ['stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca', 'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia'];
const euLongDate = t => { const d = new Date(t); return L(`${d.getDate()} ${EU_MON[d.getMonth()]} ${d.getFullYear()} r.`, d.toLocaleDateString('ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}), d.toLocaleDateString('en-GB', {day: 'numeric', month: 'long', year: 'numeric'})); };
const euWhere = dep => dep === 'cites' ? 'CITES' : L('Ptaszarni', 'Птичнике', 'the Bird House');
const euCut = (html, from, to) => { const i = from ? html.indexOf(from) : 0, j = to ? html.indexOf(to, Math.max(i, 0)) : -1; return html.slice(Math.max(i, 0), j < 0 ? undefined : j); };
// «Opis stanu zdrowia» for the letter (owner's colleague: «na protokole przyczyny, opis stanu zdrowia plus dane wnioskującego»):
// the card's condition, the last general-condition rating, the course mark, weight over 60 days, treatment going on, injuries / symptoms of 60 days.
function euHealth(a, now) {
  const x0 = midnight(now - 59 * DAY), out = [];
  // one line (owner, 21.12.2026: «why twice?»): «Stan zwierzęcia» in the card fills itself from the last rating, so the rating is shown
  // there; the card's text is added only when it was written by hand (no state_rec, ids.js stateFromScore)
  const sc = (typeof stScores === 'function' ? stScores(a) : []).sort((p, q) => q.at - p.at)[0], scT = sc ? scSummary(sc.f) : '';
  const own = a.state && !a.state_rec && !(scT && key(scT).includes(key(a.state))) ? a.state + (a.state_at ? ` (${fDateY(new Date(a.state_at).getTime())})` : '') : '';
  const stl = [sc ? `${scT} (${L('ocena', 'оценка', 'rating')} ${fDateY(sc.at)}${sc.note ? ' — ' + sc.note : ''})` : '', own].filter(Boolean).join('; ');
  if (stl) out.push([L('Stan zwierzęcia', 'Состояние животного', 'Animal condition'), stl]);
  const cur = typeof crsNow === 'function' ? crsNow(a) : null, cx = cur && crsBy(cur.f.c);
  if (cx) out.push([L('Przebieg', 'Течение', 'Course'), `${cx.n} — ${L('od', 'с', 'since')} ${fDateY(cur.at)}${cur.note ? ': ' + cur.note : ''}`]);
  const wp = (typeof wcPoints === 'function' ? wcPoints(a) : []).filter(p => p.at >= x0), big = wp.length && Math.max(...wp.map(p => p.g)) >= 2000;
  if (wp.length) out.push([L('Masa', 'Масса', 'Weight'), `${wcFmtW(wp[wp.length - 1].g, big)} (${fDateY(wp[wp.length - 1].at)})` + (wp.length > 1 ? `; ${L('zmiana od', 'изменение с', 'change since')} ${fDateY(wp[0].at)}: ${wcFmtD(wp[wp.length - 1].g - wp[0].g, big)}` : '')]);
  const rx = activeTreatments().filter(x => key(x.r.bird) === key(a.name)).map(x => x.r);
  if (rx.length) out.push([L('Leczenie w toku', 'Текущее лечение', 'Ongoing treatment'), rx.map(r => [r.f.drug, r.f.dose].filter(Boolean).join(' ') + ` (${L('od', 'с', 'since')} ${fDateY(r.at)})`).join('; ')]);
  const inj = recsOf(a).filter(r => r.k === 'injury' && r.at >= x0).sort((p, q) => q.at - p.at).slice(0, 4);
  if (inj.length) out.push([L('Urazy / objawy (60 dni)', 'Травмы / симптомы (60 дней)', 'Injuries / symptoms (60 days)'), inj.map(r => `${fDateY(r.at)}: ${[recTitle(r), r.note].filter(Boolean).join(' — ')}`).join('; ')]);
  return out;
}
async function euDoc(o) {
  const r = D.rec.find(x => x.id === o.id), a = anByName(r.bird); if (!a) throw new Error(L('Brak karty zwierzęcia', 'Нет карточки животного', 'No animal card'));
  const s = spBy(a.species_id), now = Date.now(), c = String(o.c || '').trim(), unit = String(o.unit || '').trim();
  const author = [o.fn, o.ln].map(x => String(x || '').trim()).filter(Boolean).join(' ') || nameOf(r.by);
  const [card, hist] = await Promise.all([anDoc({a: a.id, g: [], ph: false}), crsDoc({a: a.id, x0: midnight(now - 59 * DAY), x1: now})]);
  const nr = a.kw ? `${L('pod nr', 'под №', 'under no.')} ${a.kw}` : a.zims ? `${L('pod nr ZIMS', 'под № ZIMS', 'under ZIMS no.')} ${a.zims}` : '';
  const arr = a.arrived ? `${L('z', 'от', 'of')} ${fDateY(new Date(a.arrived).getTime())}${L(' r.', ' г.', '')}` : '';
  const sp = s ? `${esc(spName(s))}${s.latin ? ` (<i>${esc(s.latin)}</i>)` : ''}` : esc(a.name);
  const p1 = L(`Proszę o przeprowadzenie eutanazji zwierzęcia przebywającego w ${euWhere(a.department)}: ${sp}${nr || arr ? ' zarejestrowanego ' + [nr, arr].filter(Boolean).join(' ') : ''}${suffix(a) ? ' — ' + esc(suffix(a)) : ''}.`,
    `Прошу провести эвтаназию животного, находящегося в ${euWhere(a.department)}: ${sp}${nr || arr ? ', зарегистрированного ' + [nr, arr].filter(Boolean).join(' ') : ''}${suffix(a) ? ' — ' + esc(suffix(a)) : ''}.`,
    `I request the euthanasia of an animal kept in ${euWhere(a.department)}: ${sp}${nr || arr ? ', registered ' + [nr, arr].filter(Boolean).join(' ') : ''}${suffix(a) ? ' — ' + esc(suffix(a)) : ''}.`);
  const para = t => `<p>${esc(t).replace(/\n+/g, '</p><p>')}</p>`, hl = euHealth(a, now);
  const req = [[L('Imię i nazwisko', 'Имя и фамилия', 'Name'), author], [L('Dział / stanowisko', 'Отдел / должность', 'Unit / position'), unit || departmentName(a.department)],
    [L('Złożono w aplikacji', 'Подана в приложении', 'Filed in the app'), fDateY(r.at) + ' ' + fTime(r.at) + ' · ' + nameOf(r.by)],
    [L('Planowany termin', 'Запланированный срок', 'Planned date'), fDateY(euMs(euDayOf(r))) + (euState(r).s !== 'open' ? ' · ' + euStateLine(r) : '')]];
  const letter = `<section class="euletter"><div class="euhead"><div class="eufrom"><b>${esc(author)}</b><br>${unit ? esc(unit) : esc(L('Dział', 'Отдел', 'Department')) + ': ' + esc(departmentName(a.department))}<br>${EU_ORG.map(esc).join('<br>')}</div>
    <div class="eudt">${esc(EU_CITY)}, ${esc(euLongDate(r.at))}</div></div>
    <h1 class="eutitle">${esc(kName('euth'))}</h1>
    <div class="eutext"><p>${p1}</p>
    <h2 class="eus">${L('Przyczyny', 'Причины', 'Reasons')}</h2>${r.note ? para(r.note) : '<p>—</p>'}
    <h2 class="eus">${L('Opis stanu zdrowia', 'Описание состояния здоровья', 'Health condition')}</h2>${hl.length ? `<table class="rptab">${repRows(hl)}</table>` : `<p class="rpmuted">${L('Brak danych w karcie z ostatnich 60 dni', 'В карточке нет данных за последние 60 дней', 'No data in the card for the last 60 days')}</p>`}
    ${c ? `<h2 class="eus">${L('Uwagi', 'Замечания', 'Remarks')}</h2>${para(c)}` : ''}
    <p class="euclose">${L('Proszę o poddanie zwierzęcia eutanazji z przyczyn humanitarnych.', 'Прошу подвергнуть животное эвтаназии по гуманным соображениям.', 'I request the euthanasia of the animal on humane grounds.')}</p>
    <h2 class="eus">${L('Dane wnioskującego', 'Данные заявителя', 'Requester')}</h2><table class="rptab">${repRows(req)}</table></div>
    <div class="eusign"><span></span><small>${esc(author)}</small></div>
    <div class="eusig">${[L('Lekarz weterynarii', 'Ветеринарный врач', 'Veterinarian'), L('Zatwierdził(a)', 'Утвердил(а)', 'Approved by')].map(t => `<div><span></span><small>${esc(t)} · ${L('data, podpis', 'дата, подпись', 'date, signature')}</small></div>`).join('')}</div>
    ${c ? `<p class="rpmuted eupr">${L('Komentarz dodał(a) przy druku', 'Комментарий добавил(а) при печати', 'Comment added when printing by')}: ${esc(nameOf(me))} · ${esc(fDateY(now))} ${esc(fTime(now))}</p>` : ''}</section>`;
  // page 2: the card without its journal; page 3: course, condition, weight, treatment, events (without crsDoc's head and facts — they are on page 2)
  const page2 = euCut(card.html, '', `<h2>${L('Dziennik', 'Журнал', 'Journal')}</h2>`);
  const page3 = `<h1 class="eup3">${L('Zdarzenia i obserwacje', 'События и наблюдения', 'Events and observations')}</h1><p class="rpsum">${esc([s ? spName(s) : '', suffix(a) || a.name].filter(Boolean).join(' · '))} · ${L('ostatnie 60 dni', 'последние 60 дней', 'last 60 days')} (${esc(fDateY(midnight(now - 59 * DAY)))} – ${esc(fDateY(now))})</p>`
    + euCut(hist.html, '<h2>', '<p class="rpfoot">');
  const foot = (hist.html.match(/<p class="rpfoot">[\s\S]*$/) || [''])[0];
  return {title: `${kName('euth')} — ${[s ? spName(s) : '', suffix(a) || a.name].filter(Boolean).join(' ')} ${fDateY(now)}`.replace(/\s+/g, ' ').trim(),
    html: letter + '<div class="eupb"></div>' + page2 + '<div class="eupb"></div>' + page3 + foot};
}

/* ---------- clicks ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-euday],[data-eudone],[data-eumove],[data-eucancel],[data-euprint],[data-euclose],[data-eugo]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation(); const d = b.dataset;
  if (d.euday != null) { const f = F(); if (f) { f.fv.day = euDay(+d.euday); render(); } return; }
  if (d.euclose) { st.eup = null; return render(); }
  if (d.euprint) { st.eup = Object.assign({id: d.euprint, c: ''}, euWho(me)); return render(); }
  if (d.eugo) { const t = document.getElementById('euc'), p = st.eup; if (t) p.c = t.value; st.eup = null; return repOpen(euDoc, {id: p.id, c: p.c || '', fn: p.fn, ln: p.ln, unit: p.unit}); }
  const r = D.rec.find(x => x.id === (d.eudone || d.eumove || d.eucancel)); if (!r) return;
  const a = anByName(r.bird);
  if (d.eudone) { if (!a) return toast(L('Brak karty zwierzęcia', 'Нет карточки животного', 'No animal card'));
    newAdd({step: 'form', kind: 'leave', target: 'animal', ani: a.id, fv: {why: 1, euth: r.id}, note: L('Eutanazja — wniosek z ', 'Эвтаназия — заявка от ', 'Euthanasia — request of ') + fDay(r.at) + (r.note ? ': ' + r.note : '')});
    return render(); }
  try {
    if (d.eumove) { await addRecord('euth_x', r.bird, r.sp, {of: r.id, act: 'move', to: euDay(1)}, '', Date.now(), undefined, r.department); toast(L('Przeniesiono na jutro', 'Перенесено на завтра', 'Moved to tomorrow')); }
    if (d.eucancel) {
      if (!await askConfirm(L('Anulować wniosek o eutanazję?', 'Отменить заявку на эвтаназию?', 'Cancel the euthanasia request?'), L('Zniknie z „Teraz”, wpis zostanie w dzienniku.', 'Исчезнет из «Сейчас», запись останется в журнале.', 'It leaves «Now»; the record stays in the journal.'), L('Anuluj wniosek', 'Отменить заявку', 'Cancel the request'), true)) return;
      await addRecord('euth_x', r.bird, r.sp, {of: r.id, act: 'cancel'}, '', Date.now(), undefined, r.department); toast(L('Wniosek anulowany', 'Заявка отменена', 'Request cancelled')); }
  } catch (x) { toast(errText(x)); }
  render();
}, true);
document.addEventListener('input', e => { const t = e.target; if (st.eup && t.dataset && t.dataset.eupf) st.eup[t.dataset.eupf] = t.value; });
document.addEventListener('change', e => {
  const t = e.target;
  if (st.eup && t.dataset && t.dataset.eupwho) { const c = st.eup.c; Object.assign(st.eup, t.value === '_' ? {who: '_', fn: '', ln: '', unit: ''} : euWho(t.value), {c}); return render(); }
  const f = F(); if (!f || !t.dataset || !t.dataset.eudate) return;
  f.fv.day = t.value && t.value >= euDay(0) ? t.value : euDay(0); setTimeout(render, 0);
});
addEventListener('DOMContentLoaded', () => {
  const _g = go; go = function (o) { if (o && o.scr) st.eup = null; return _g(o); };
  const _r = render; render = function () {
    _r.apply(this, arguments); const app = document.querySelector('#app > .app');
    if (st.eup && app && st.gate === 'app') app.insertAdjacentHTML('beforeend', euSheet());
  };
});
document.head.insertAdjacentHTML('beforeend', '<style>'
  + '.euacts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.euacts .bl-btn{flex:1 1 calc(50% - 6px);min-height:42px}'
  + '.eubox{margin:0 0 12px;padding:12px;border-radius:16px;background:var(--card);box-shadow:var(--shadow-card)}.eubox>b{display:block;font:700 15px/1.3 var(--font-text)}.eubox.late>b{color:var(--health)}'
  + '.eufrom{align-items:center}.eudate{width:auto;min-width:150px;min-height:40px}.eudate.on{border-color:var(--ink)}'
  + '.bl-task .euacts{grid-column:1/-1}'
  + '.euletter{font-size:14px;line-height:1.55}.euhead{display:flex;justify-content:space-between;gap:24px;align-items:flex-start}.eufrom{line-height:1.45}.eudt{white-space:nowrap}'
  + '.repdoc h1.eutitle{text-align:center;font:800 16px/1.3 Inter,Arial,sans-serif;margin:36px 0 16px}.eutext p{margin:0 0 12px;text-align:justify}.repdoc h2.eus{margin:16px 0 6px;font:800 13.5px/1.3 Inter,Arial,sans-serif;border:0;padding:0}.eutext .rptab{font-size:12.5px}.euclose{margin-top:16px!important}'
  + '.eusign{margin:36px 0 0 auto;width:220px;text-align:center}.eusign span,.eusig span{display:block;height:40px;border-bottom:1px solid #333}.eusign small,.eusig small{display:block;margin-top:4px;font-size:11px;color:#555}'
  + '.eusig{display:grid;grid-template-columns:repeat(2,1fr);gap:28px;margin:44px 0 8px}.eupr{margin-top:20px;font-size:11.5px}.repdoc h1.eup3{margin-top:0}'
  + '.eupb{break-before:page;page-break-before:always;height:0;margin:26px -20px;border-top:2px dashed #c7cfca}'
  + '@media print{.eupb{border:0;margin:0}body.repp #repprint .repdoc{padding:0 6mm}}'
  + '</style>');
