// notify.js — v2: notifications (push) — subscriptions of one user, sent only to that user's devices where they are on.
// Subscriptions (table notify_subs, own rows only):
//   kind 'task'  target = treatment / observation / feeding record — a reminder at each dose / check / feeding time
//                (opts.lead: 0 / 15 / 30 min before), a task without times — every day at opts.at ('09:00');
//   kind 'an' / 'pl' / 'sp' / 'rec'  target = card / record — opts.ev: 'rec' new records, 'task' task reminders of the animal(s),
//                'edit' changes of the card, 'com' new comments (record);
//   kind 'once'  a one-time reminder: opts {text, at (ISO), link {k, id} or null}.
// Devices (table push_devices, own rows only): one row per device (id kept on the device, store v2ntfdev), label, push address
//   (endpoint + keys from the browser's push service, VAPID key NTF_VAPID), language of the texts, enabled.
//   Pushes go only to the user's enabled devices. The Edge Function «notify» sends them (every minute from pg_cron) and the
//   service worker (sw.js) shows them; a tap opens the app at ?n=<kind>:<id>.
// Prototype (window.__PROTO): no browser prompt and no push address; «Test notification» shows a preview banner in the app.
// Where: «⋯» menus of a task (treatment, observation, feeding), its record card and the forms that create one — «Remind me»; a bell in the top bar of animal / enclosure /
//   species / record cards — what to be told about + one-time reminders; «More» → «Notifications» (scr 'ntf') — this device
//   (on / off, test), other devices, all subscriptions (open, delete).
// For colleagues (staff / admin): one row of chips «Przypominaj: Ja · Anna · …» (task menu, record card, forms; the time below it) and
//   «Komu przypomnieć: Ja · Anna · …» in one-time reminders; a colleague's chip creates the same row for that account (notify_subs.created_by = me, NTF.given). The colleague sees it in their own
//   list («ustawił(a): …») and can delete it; the one who set it sees it under «Dla innych» and in the chips. Only active accounts of
//   the record's department are offered. Without the created_by column (site before the migration) these controls stay hidden.
// The tables missing (site before the migration) — everything here stays hidden.
// Loads after exports.js, before ux4.js / main.js.

BirdLog.icons.bell = BirdLog.icons.bell || '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>';
const NTF = {on: false, subs: [], dev: [], given: [], others: false, busy: false, ti: 0, open: new Set()};
const NTF_VAPID = 'BMZuAmtRjFdGVN8Hfe9NX9vR-NW25cCJOTKIj7UQllsa11RRK_stMhxH7V9XMMSCGGkXkpelNgoe15h2Q0l8KeU'; // public VAPID key of the push server (Edge Function «notify»; both keys in Supabase Vault)
const ntfDevId = (() => { let v = store.get('v2ntfdev'); if (!v) { v = uuid(); store.set('v2ntfdev', v); } return v; })();
const NTD = {text: '', date: '', time: '09:00'}; // draft of a one-time reminder
LOAD.ntf = async () => {
  const [a, b, c] = await Promise.all([sb.from('notify_subs').select('*').eq('user_id', me).order('created_at', {ascending: true}),
    sb.from('push_devices').select('*').eq('user_id', me).order('created_at', {ascending: true}),
    sb.from('notify_subs').select('*').eq('created_by', me).order('created_at', {ascending: true})]);
  NTF.on = !a.error && !b.error; NTF.subs = a.data || []; NTF.dev = b.data || [];
  NTF.others = NTF.on && !c.error; NTF.given = (c.data || []).filter(x => x.user_id !== me);
  if (NTF.on) setTimeout(ntfRefresh, 0);
};
// the push address of this device (needs the service worker of the site; the prototype has none)
const ntfKey = () => Uint8Array.from(atob(NTF_VAPID.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - NTF_VAPID.length % 4) % 4)), c => c.charCodeAt(0));
async function ntfPush(ask) {
  const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (!reg || !reg.pushManager) return null;
  return ((await reg.pushManager.getSubscription()) || (ask ? await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: ntfKey()}) : null));
}
// on start: this device still allowed? push address and language up to date
async function ntfRefresh() {
  const th = ntfThis(); if (!th || !th.enabled || window.__PROTO || !('Notification' in window)) return;
  try {
    if (Notification.permission !== 'granted') { await sb.from('push_devices').update({enabled: false}).eq('id', th.id); th.enabled = false; return render(); }
    const j = ((await ntfPush(true)) || {toJSON: () => ({})}).toJSON(), day = Date.now() - new Date(th.last_seen).getTime() > DAY;
    if (j.endpoint && (j.endpoint !== th.endpoint || th.lang !== lang || day)) { const row = {endpoint: j.endpoint, keys: j.keys, lang, last_seen: new Date().toISOString()}; must(await sb.from('push_devices').update(row).eq('id', th.id)); Object.assign(th, row); }
  } catch (x) {}
}

const ntfSub = (k, id) => NTF.subs.find(s => s.kind === k && s.target === id);
const ntfOnce = id => NTF.subs.filter(s => s.kind === 'once' && s.opts && s.opts.link && s.opts.link.id === id);
const ntfThis = () => NTF.dev.find(d => d.id === ntfDevId);
const ntfHere = () => !!(ntfThis() && ntfThis().enabled);
const ntfHas = (k, id) => !!(ntfSub(k, id) || ntfOnce(id).length || (k === 'rec' && ntfSub('task', id)));
// colleagues: who can get a reminder of something in department dep (active accounts that see it), and what I set for them
const ntfPeople = dep => !NTF.others || !canWrite() ? [] : [...D.prof.values()].filter(p => p.id !== me && p.active !== false && p.show_in_lists !== false && !!p.test_mode === inTest() && (inTest() || !dep || (p.departments || ['ptaszarnia']).includes(dep)))
  .sort((x, y) => nameOf(x.id).localeCompare(nameOf(y.id)));
const ntfGiven = (k, id, u) => NTF.given.find(s => s.kind === k && s.target === id && s.user_id === u);
const ntfDep = (k, id) => { const o = k === 'an' ? anById(id) : k === 'pl' ? plById(id) : (k === 'rec' || k === 'task') ? ntfRec(id) : null; return o ? o.department || 'ptaszarnia' : null; };
const ntfByTxt = s => s.created_by && s.created_by !== me ? ' · ' + L('ustawił(a): ', 'поставил(а): ', 'set by ') + nameOf(s.created_by) : '';
const ntfWhoLbl = () => L('Przypominaj', 'Напоминать', 'Remind');
const ntfWho = (attr, people, sel, label, extra, more) => !people.length && !extra ? '' : `<div class="ntwho"><span>${label || L('Przypomnij też', 'Напомнить также', 'Also remind')}</span><div class="bl-chips">${extra || ''}${people.map(p => `<button type="button" class="bl-chip phrase" ${attr}="${esc(p.id)}"${more || ''} aria-pressed="${sel.has(p.id)}">${sel.has(p.id) ? ic('bell', 14, 2.4) : ''}${esc(nameOf(p.id))}</button>`).join('')}</div></div>`;
async function ntfGive(u, k, id, opts) {
  try { NTF.given.push(must(await sb.from('notify_subs').insert({id: uuid(), user_id: u, created_by: me, kind: k, target: id || null, opts}).select().single())); return true; }
  catch (x) { toast(x && x.code === '23505' ? nameOf(u) + L(' już ma włączone przypomnienia o tym', ' уже получает напоминания об этом', ' already gets reminders about this') : errText(x)); return false; }
}
async function ntfUngive(sid) { must(await sb.from('notify_subs').delete().eq('id', sid)); NTF.given = NTF.given.filter(s => s.id !== sid); }
function ntfLabel() {
  const u = navigator.userAgent, os = /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : L('Urządzenie', 'Устройство', 'Device');
  const br = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : '';
  return br ? `${os} · ${br}` : os;
}
// tasks
const ntfRec = id => D.rec.find(r => r.id === id);
const ntfTimes = r => Array.isArray(r.f.feedTimes) ? feedTimes(r) : Array.isArray(r.f.times) ? r.f.times : [];
const ntfTk = r => Array.isArray(r.f.feedTimes) || r.k === 'feed' ? 'feed' : r.k === 'watch' ? 'watch' : r.k === 'euth' ? 'euth' : 'tstart';
const ntfLive = id => taskCards().some(x => (x.rx && x.rx.id === id) || (x.watch && x.watch.id === id) || x.rec === id || (x.euth && x.euth.id === id)) || rxPlanned().some(x => x.r.id === id);
const ntfTaskName = r => ({tstart: r.f.drug || kName('tstart'), watch: kName('watch'), feed: kName('feed'), euth: kName('euth')})[ntfTk(r)];
const ntfIcon = r => ({tstart: 'pill', watch: 'eye', feed: 'bowl', euth: 'euthdoc'})[ntfTk(r)];
const ntfEach = r => ({tstart: L('każdego podania', 'каждой подачи', 'each dose'), watch: L('każdej oceny', 'каждой оценки', 'each check'), feed: L('każdego karmienia', 'каждого кормления', 'each feeding'), euth: L('codziennie', 'каждый день', 'every day')})[ntfTk(r)];
const NT_LEADS = () => [[0, L('O czasie', 'В срок', 'On time')], [15, L('15 min wcześniej', 'за 15 мин', '15 min before')], [30, L('30 min wcześniej', 'за 30 мин', '30 min before')]];
const ntfWhen = at => (at < today0() + DAY ? L('dziś ', 'сегодня ', 'today ') : at < today0() + 2 * DAY ? L('jutro ', 'завтра ', 'tomorrow ') : fDate(at) + ' ') + fTime(at);
function ntfNext(s) {
  const r = ntfRec(s.target); if (!r) return null;
  const tm = ntfTimes(r), lead = tm.length ? (+s.opts.lead || 0) * 60000 : 0, list = tm.length ? tm : [s.opts.at || '09:00'], d0 = Math.max(today0(), rxStart(r) || 0);
  for (let d = 0; d < 2; d++) for (const t of list) { const [h, m] = t.split(':').map(Number), at = new Date(d0 + (d + .5) * DAY).setHours(h, m, 0, 0) - lead; if (at > Date.now()) return at; }
  return null;
}
function ntfTaskSub(s, r) {
  const tm = ntfTimes(r), lead = +s.opts.lead || 0, nx = ntfNext(s);
  const how = tm.length ? (lead ? L(`${lead} min przed `, `за ${lead} мин до `, `${lead} min before `) : L('w chwili ', 'в момент ', 'at ')) + ntfEach(r) : L('codziennie o ', 'каждый день в ', 'daily at ') + (s.opts.at || '09:00');
  return how + (nx ? ' · ' + L('następne ', 'следующее ', 'next ') + ntfWhen(nx) : '');
}
const ntfWarn = () => `<div class="ntwarn">${ic('bell', 16)}<span>${L('Na tym urządzeniu powiadomienia są wyłączone', 'На этом устройстве уведомления выключены', 'Notifications are off on this device')}</span><button class="bl-btn" data-ntf-enable="1">${L('Włącz', 'Включить', 'Turn on')}</button></div>`;
function ntfTaskBody(id) {
  const r = ntfRec(id); if (!r) return '';
  const s = ntfSub('task', id), on = !!s, tm = ntfTimes(r), gv = NTF.given.filter(g => g.kind === 'task' && g.target === id), base = s || gv[0];
  const ppl = ntfPeople(r.department || 'ptaszarnia'), sel = new Set(gv.map(g => g.user_id));
  const meChip = `<button type="button" class="bl-chip phrase" data-ntf-task="${esc(id)}" aria-pressed="${on}">${on ? ic('bell', 14, 2.4) : ''}${L('Ja', 'Мне', 'Me')}</button>`;
  return `${ntfWho('data-ntf-tw', ppl, sel, L('Komu', 'Кому', 'Who'), meChip, ` data-id="${esc(id)}"`)}
  ${base ? (tm.length ? `<div class="ntwho"><span>${L('Kiedy', 'Когда', 'When')}</span><div class="bl-chips ntlead">${NT_LEADS().map(([v, t]) => `<button class="bl-chip phrase" data-ntf-lead="${v}" data-id="${esc(id)}" aria-pressed="${(+base.opts.lead || 0) === v}">${t}</button>`).join('')}</div></div>`
    : `<label class="ntat"><span>${L('Godzina', 'Время', 'Time')}</span><input type="time" class="inp" data-ntf-at="${esc(id)}" value="${esc(base.opts.at || '09:00')}"></label>`) : ''}`;
}
function ntfTaskBlock(id) {
  const r = ntfRec(id); if (!NTF.on || !r) return '';
  const s = ntfSub('task', id), on = !!s, tm = ntfTimes(r), gv = NTF.given.filter(g => g.kind === 'task' && g.target === id), base = s || gv[0];
  const ppl = ntfPeople(r.department || 'ptaszarnia'), sel = new Set(gv.map(g => g.user_id));
  const meChip = `<button type="button" class="bl-chip phrase" data-ntf-task="${esc(id)}" aria-pressed="${on}">${on ? ic('bell', 14, 2.4) : ''}${L('Ja', 'Мне', 'Me')}</button>`;
  const any = on || sel.size > 0, open = NTF.open.has(id);
  return ntfFold('task:' + id, open, any, ntfNames(on, sel),
    `${ntfWho('data-ntf-tw', ppl, sel, L('Komu', 'Кому', 'Who'), meChip, ` data-id="${esc(id)}"`)}
  ${base ? (tm.length ? `<div class="ntwho"><span>${L('Kiedy', 'Когда', 'When')}</span><div class="bl-chips ntlead">${NT_LEADS().map(([v, t]) => `<button class="bl-chip phrase" data-ntf-lead="${v}" data-id="${esc(id)}" aria-pressed="${(+base.opts.lead || 0) === v}">${t}</button>`).join('')}</div></div>`
    : `<label class="ntat"><span>${L('Godzina', 'Время', 'Time')}</span><input type="time" class="inp" data-ntf-at="${esc(id)}" value="${esc(base.opts.at || '09:00')}"></label>`) : ''}`,
    '', on && !ntfHere() ? `<div class="ntc-warn">${ntfWarn()}</div>` : '');
}
// after the list of a «⋯» menu (not inside: .mlist styles every button in it)
function ntfAfterList(h, block) {
  const i = h.indexOf('<div class="mlist">'); if (i < 0 || !block) return h;
  const re = /<\/?div\b/g; re.lastIndex = i; let d = 0, m;
  while ((m = re.exec(h))) { d += m[0] === '<div' ? 1 : -1; if (!d) { const e = m.index + 6; return h.slice(0, e) + block + h.slice(e); } }
  return h;
}
const _treatMenuN = treatMenu; treatMenu = function () { return ntfAfterList(_treatMenuN(), ntfTaskBlock(st.tmenu)); };
const _watchMenuN = watchMenu; watchMenu = function () { return ntfAfterList(_watchMenuN(), ntfTaskBlock(st.wmenu)); };
const _feedingMenuN = feedingMenu; feedingMenu = function () { return ntfAfterList(_feedingMenuN(), ntfTaskBlock(st.feedMenu)); };

// cards: a bell in the top bar
function ntfName(k, id) {
  if (k === 'an') { const a = anById(id); return a ? anLine(a) : ''; }
  if (k === 'pl') { const p = plById(id); return p ? plPath(p) : ''; }
  if (k === 'sp') { const s = spBy(id); return s ? spName(s) : ''; }
  if (k === 'rec' || k === 'task') { const r = ntfRec(id); return r ? `${recTitle(r)} · ${recWho(r)}` : ''; }
  return '';
}
function ntfBell(h, k, id) {
  if (!NTF.on || !id) return h;
  const i = h.indexOf('<div class="topbar">'), j = i < 0 ? -1 : h.indexOf('</span>', i); if (j < 0) return h;
  const p = j + 7, ph = '<span style="width:40px"></span>', on = ntfHas(k, id);
  const btn = `<button class="bl-x ntbell${on ? ' on' : ''}" data-ntf-bell="${k}" data-id="${esc(id)}" aria-pressed="${on}" aria-label="${L('Powiadomienia', 'Уведомления', 'Notifications')}">${ic('bell', 18)}</button>`;
  return h.slice(0, p) + btn + (h.startsWith(ph, p) ? h.slice(p + ph.length) : h.slice(p));
}
// (18.12.2026) no bell in the cards' top bar any more: every card has the reminder row at its bottom (ntfCardBlock below)
const NT_EV = k => {
  const rec = ['rec', L('Nowe wpisy', 'Новые записи', 'New records'), k === 'sp' ? L('wpisy o zwierzętach tego gatunku', 'записи о животных этого вида', 'records about animals of this species') : L('ktoś doda wpis do dziennika karty', 'кто-то добавит запись в журнал карточки', 'someone adds a record to the card journal')];
  const task = ['task', L('Przypomnienia o zadaniach', 'Напоминания по задачам', 'Task reminders'), k === 'pl' ? L('leczenie, obserwacja, karmienie mieszkańców — o czasie', 'лечение, наблюдение, кормление жителей — по времени', 'treatment, observation, feeding of the residents — on time') : L('leczenie, obserwacja, karmienie — o czasie', 'лечение, наблюдение, кормление — по времени', 'treatment, observation, feeding — on time')];
  const edit = ['edit', k === 'rec' ? L('Zmiany wpisu', 'Изменения записи', 'Changes of the record') : L('Zmiany karty', 'Изменения карточки', 'Changes of the card'),
    ({an: L('miejsce, obrączka, archiwum', 'место, кольцо, архив', 'place, ring, archive'), pl: L('nazwa, opis, miejsca w środku', 'название, описание, места внутри', 'name, description, places inside'), sp: L('opis, terminy, zdjęcia', 'описание, сроки, фото', 'description, periods, photos'), rec: L('opis i dane wpisu', 'описание и данные записи', 'description and data of the record')})[k]];
  const com = ['com', L('Nowe komentarze', 'Новые комментарии', 'New comments'), L('komentarze i odpowiedzi do wpisu', 'комментарии и ответы к записи', 'comments and replies to the record')];
  return ({an: [rec, task, edit], pl: [rec, task, edit], sp: [rec, edit], rec: [com, edit]})[k] || [];
};
// everything about notifications of one card: what to be told about (new records / changes / comments) and one-time reminders
function ntfSubsBody(k, id) {
  const s = ntfSub(k, id), ev = (s && s.opts.ev) || [], onces = id ? ntfOnce(id) : [];
  if (!NTD.date) NTD.date = ymd(today0() + DAY);
  return `${k === 'once' ? '' : `<div class="ntevs">${NT_EV(k).map(([e, t, sm]) => { const on = ev.includes(e); return `<button class="tgl2${on ? ' on' : ''}" role="checkbox" aria-checked="${on}" data-ntf-ev="${e}"><span class="box">${on ? ic('check', 14, 3) : ''}</span><span><b>${t}</b><small>${sm}</small></span></button>`; }).join('')}</div>
  <div class="sec"><span>${L('Przypomnij jednorazowo', 'Напомнить один раз', 'Remind once')}</span><span>${onces.length || ''}</span></div>`}
  ${onces.length ? `<div class="mgrp">${onces.map(ntfOnceRow).join('')}</div>` : ''}
  <div class="ntonce"><input class="inp" id="ntftext" maxlength="200" value="${esc(NTD.text)}" placeholder="${L('Co przypomnieć? Np. zważyć pisklęta', 'Что напомнить? Например: взвесить птенцов', 'What to remind? E.g. weigh the chicks')}">
   <div class="frow"><input type="date" class="inp" data-ntfd="date" value="${esc(NTD.date)}" min="${ymd(Date.now())}"><input type="time" class="inp" data-ntfd="time" value="${esc(NTD.time)}"></div>
   ${(() => { const ppl = ntfPeople(id ? ntfDep(k, id) : null), w = NTD.who || new Set([me]); return ntfWho('data-ntf-ow', ppl, w, L('Komu przypomnieć', 'Кому напомнить', 'Remind whom'), `<button type="button" class="bl-chip phrase" data-ntf-ow="${esc(me)}" aria-pressed="${w.has(me)}">${w.has(me) ? ic('bell', 14, 2.4) : ''}${L('Ja', 'Мне', 'Me')}</button>`); })()}
   <button class="bl-btn solid wide" data-ntf-once="1">${ic('plus', 18, 2.6)}${L('Dodaj przypomnienie', 'Добавить напоминание', 'Add reminder')}</button></div>`;
}
// a new one-time reminder from «Powiadomienia» (the only sheet left)
function ntfSheet() {
  const n = st.nsheet; if (!n || !NTF.on) return '';
  return `<div class="scrim ntscrim" data-ntf-close="1"></div><div class="bl-sheet ntsheet" role="dialog"><div class="grip"></div><div class="head"><h3>${ic('bell', 20)}${L('Nowe przypomnienie', 'Новое напоминание', 'New reminder')}</h3><button class="bl-x" data-ntf-close="1" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">${ic('x', 18)}</button></div>
  ${ntfHere() ? '' : ntfWarn()}${ntfSubsBody('once', '')}</div>`;
}
// the reminder row at the bottom of every card (record, animal, place, species): the people who get anything about it
// («Ja» first) or a red «Brak przypomnień»; opened — the task's reminder (who · when), what to be told about, one-time reminders
const ntfCtx = b => { const w = b && b.closest('[data-ntk]'); return w ? {k: w.dataset.ntk, id: w.dataset.id} : st.nsheet; };
function ntfCardBlock(k, id) {
  if (!NTF.on || !id) return '';
  const live = k === 'rec' && (ntfLive(id) || (typeof pnOn === 'function' && pnOn(D.rec.find(x => x.id === id)))), ts = live ? ntfSub('task', id) : null, es = ntfSub(k, id), onces = ntfOnce(id);
  const gv = NTF.given.filter(g => (g.kind === 'task' && g.target === id) || (g.kind === 'once' && g.opts && g.opts.link && g.opts.link.id === id));
  const me1 = !!(ts || (es && (es.opts.ev || []).length) || onces.length), who = new Set(gv.map(g => g.user_id));
  const any = me1 || who.size > 0, open = NTF.open.has(id);
  const task = live ? ntfTaskBody(id) : '';
  return `<div class="ntcard ntcardall" data-ntk="${k}" data-id="${esc(id)}">${ntfFold('card:' + id, open, any, ntfNames(me1, who), `${task ? `<div class="sub2">${L('Zadanie', 'Задача', 'Task')}</div>${task}` : ''}${ntfSubsBody(k, id)}`, 'big', !ntfHere() && me1 ? `<div class="ntc-warn">${ntfWarn()}</div>` : '')}</div>`;
}
// «More» → «Notifications»
const NT_SCR = {an: 'card', pl: 'pcard', sp: 'scard', rec: 'rcard', task: 'rcard'}, NT_KEY = {an: 'ani', pl: 'plc', sp: 'sp', rec: 'rec', task: 'rec'};
function ntfOpen(k, id) { if (k === "feedback") return window.openFeedback(id); if (k === 'ntf') { st.nsheet = null; return go({scr: 'ntf'}); } if (!NT_SCR[k] || !id) return; st.nsheet = null; const o = {scr: NT_SCR[k]}; o[NT_KEY[k]] = id; if (k === 'sp') { o.spTab = 'wild'; st.acc = new Set(); } go(o); }
const ntfRow = (k, id, icon, t, sm, sid, dim) => `<div class="ntsub${dim ? ' dim' : ''}"><button class="ntopen" ${id ? `data-ntf-open="${k}" data-id="${esc(id)}"` : 'disabled'}><span class="mic2">${ic(icon, 20)}</span><span class="mt"><b>${esc(t)}</b><small>${esc(sm)}</small></span></button><button class="bl-x ntdel" data-ntf-del="${esc(sid)}" aria-label="${L('Usuń', 'Удалить', 'Delete')}">${ic('x', 16)}</button></div>`;
function ntfOnceRow(s) {
  const at = new Date(s.opts.at).getTime(), l = s.opts.link, past = at <= Date.now();
  return ntfRow(l && l.k, l && l.id, 'clock', s.opts.text, (past ? L('wysłane · ', 'отправлено · ', 'sent · ') : '') + ntfWhen(at) + (l && ntfName(l.k, l.id) ? ' · ' + ntfName(l.k, l.id) : '') + ntfByTxt(s), s.id, past);
}
const NT_EVS = () => ({rec: L('nowe wpisy', 'новые записи', 'new records'), task: L('zadania', 'задачи', 'tasks'), edit: L('zmiany', 'изменения', 'changes'), com: L('komentarze', 'комментарии', 'comments')});
const NT_KICON = {an: 'bird', pl: 'home', sp: 'book', rec: 'list'};
function ntfScreen() {
  const th = ntfThis(), here = ntfHere(), others = NTF.dev.filter(d => d.id !== ntfDevId);
  const tasks = NTF.subs.filter(s => s.kind === 'task'), cards = NTF.subs.filter(s => NT_KICON[s.kind]), onces = NTF.subs.filter(s => s.kind === 'once').sort((a, b) => String(a.opts.at).localeCompare(String(b.opts.at)));
  const sw = (attr, on) => `<button class="ntswb" ${attr} role="switch" aria-checked="${on}" aria-label="${L('Powiadomienia', 'Уведомления', 'Notifications')}"><i class="ntsw"></i></button>`;
  const devRow = (d, mine) => `<div class="ntsub"><div class="ntopen"><span class="mic2">${ic(mine ? 'bell' : 'grid', 20)}</span><span class="mt"><b>${esc(d ? d.label : ntfLabel())}${mine ? ` <em class="ntme">${L('to urządzenie', 'это устройство', 'this device')}</em>` : ''}</b><small>${(d && d.enabled) ? L('powiadomienia włączone', 'уведомления включены', 'notifications on') : L('powiadomienia wyłączone', 'уведомления выключены', 'notifications off')}${d && !mine && d.last_seen ? ' · ' + L('ostatnio ', 'был ', 'seen ') + fDate(new Date(d.last_seen).getTime()) : ''}</small></span></div>${sw(`data-ntf-dev="${esc(d ? d.id : ntfDevId)}"`, !!(d && d.enabled))}${mine ? '' : `<button class="bl-x ntdel" data-ntf-devdel="${esc(d.id)}" aria-label="${L('Usuń urządzenie', 'Удалить устройство', 'Remove device')}">${ic('x', 16)}</button>`}</div>`;
  const taskRow = s => { const r = ntfRec(s.target), live = r && ntfLive(s.target);
    return ntfRow('task', r && s.target, r ? ntfIcon(r) : 'clock', r ? `${ntfTaskName(r)} · ${recWho(r)}` : L('Wpis usunięty', 'Запись удалена', 'Record deleted'), (live ? ntfTaskSub(s, r) : L('zadanie zakończone — przypomnień nie będzie', 'задача завершена — напоминаний не будет', 'task finished — no more reminders')) + ntfByTxt(s), s.id, !live); };
  const givenRow = g => { const r = g.kind === 'task' ? ntfRec(g.target) : null, l = g.opts && g.opts.link, at = g.kind === 'once' ? new Date(g.opts.at).getTime() : 0;
    const what = g.kind === 'task' ? (r ? `${ntfTaskName(r)} · ${recWho(r)}` : L('Wpis usunięty', 'Запись удалена', 'Record deleted')) : g.opts.text;
    const sm = g.kind === 'task' ? (r && ntfLive(g.target) ? ntfTaskSub(g, r).split(' · ')[0] : L('zadanie zakończone', 'задача завершена', 'task finished')) : ntfWhen(at) + (l && ntfName(l.k, l.id) ? ' · ' + ntfName(l.k, l.id) : '');
    return ntfRow(g.kind === 'task' ? 'task' : l && l.k, g.kind === 'task' ? r && g.target : l && l.id, g.kind === 'task' ? (r ? ntfIcon(r) : 'clock') : 'clock', `${nameOf(g.user_id)} — ${what}`, sm, g.id, g.kind === 'once' ? at <= Date.now() : !(r && ntfLive(g.target))).replace('data-ntf-del=', 'data-ntf-gdel='); };
  const given = NTF.given.filter(g => g.kind === 'task' || g.kind === 'once');
  const cardRow = s => { const nm = ntfName(s.kind, s.target), ev = (s.opts.ev || []).map(e => NT_EVS()[e]).filter(Boolean).join(' · ');
    return ntfRow(s.kind, nm && s.target, NT_KICON[s.kind], nm || L('Karta usunięta', 'Карточка удалена', 'Card deleted'), ev, s.id, !nm); };
  return `${head(L('Powiadomienia', 'Уведомления', 'Notifications'))}<div class="scroll ntscr">
  <div class="sec"><span>${L('Urządzenia', 'Устройства', 'Devices')}</span><span>${NTF.dev.length || ''}</span></div>
  <div class="mgrp">${devRow(th, true)}${here ? `<button class="mrow" data-ntf-test="1"><span class="mic2">${ic('bell', 20)}</span><span class="mt"><b>${L('Powiadomienie próbne', 'Пробное уведомление', 'Test notification')}</b><small>${L('przyjdzie za 3 sekundy', 'придёт через 3 секунды', 'arrives in 3 seconds')}</small></span></button>` : ''}${others.map(d => devRow(d, false)).join('')}</div>
  <div class="sec"><span>${L('Zadania', 'Задачи', 'Tasks')}</span><span>${tasks.length || ''}</span></div>
  ${tasks.length ? `<div class="mgrp">${tasks.map(taskRow).join('')}</div>` : `<p class="empty ntempty">${L('Włącz w menu ⋯ zadania w „Teraz”', 'Включается в меню ⋯ задачи в «Сейчас»', 'Turn on in the ⋯ menu of a task in “Now”')}</p>`}
  <div class="sec"><span>${L('Karty i wpisy', 'Карточки и записи', 'Cards and records')}</span><span>${cards.length || ''}</span></div>
  ${cards.length ? `<div class="mgrp">${cards.map(cardRow).join('')}</div>` : `<p class="empty ntempty">${L('Dzwonek w górnym pasku karty', 'Колокольчик в верхней панели карточки', 'The bell in the top bar of a card')}</p>`}
  ${onces.length ? `<div class="sec"><span>${L('Moje przypomnienia', 'Мои напоминания', 'My reminders')}</span><span>${onces.length}</span></div><div class="mgrp">${onces.map(ntfOnceRow).join('')}</div>` : ''}
  ${given.length ? `<div class="sec"><span>${L('Dla innych', 'Для других', 'For others')}</span><span>${given.length}</span></div><div class="mgrp">${given.map(givenRow).join('')}</div>` : ''}
  <button class="bl-btn wide ntnew" data-ntf-new="1">${ic('plus', 18, 2.6)}${L('Nowe przypomnienie', 'Новое напоминание', 'New reminder')}</button>
</div>`;
}
const _nowNtf = nowScreen;
nowScreen = function () { return st.scr === 'ntf' ? ntfScreen() : _nowNtf(); };
const _moreNtf = moreScreen;
moreScreen = function () {
  const h = _moreNtf(); if (!NTF.on) return h;
  const i = h.indexOf('data-scr="exp"'), e = i < 0 ? -1 : h.indexOf('</button>', i) + 9; if (e < 9) return h;
  const n = NTF.subs.filter(s => s.kind !== 'once' || new Date(s.opts.at).getTime() > Date.now()).length;
  return h.slice(0, e) + `<button class="mrow" data-scr="ntf"><span class="mic2">${ic('bell', 20)}</span><span class="mt"><b>${L('Powiadomienia', 'Уведомления', 'Notifications')}</b><small>${ntfHere() ? L('subskrypcje i przypomnienia', 'подписки и напоминания', 'subscriptions and reminders') : L('wyłączone na tym urządzeniu', 'выключены на этом устройстве', 'off on this device')}</small></span>${n ? `<em>${n}</em>` : ''}<span class="chev">${ic('chev', 16, 2.4)}</span></button>` + h.slice(e);
};

// this device: on / off
async function ntfEnable() {
  const proto = !!window.__PROTO; // prototype: no browser prompt, no push address
  if (!proto) {
    if (!('Notification' in window) || !('serviceWorker' in navigator)) { toast(/iPhone|iPad/.test(navigator.userAgent) ? L('Na iPhonie: Udostępnij → „Do ekranu początkowego”, potem otwórz aplikację stamtąd', 'На iPhone: «Поделиться» → «На экран Домой», потом открой приложение оттуда', 'On iPhone: Share → “Add to Home Screen”, then open the app from there') : L('Ta przeglądarka nie obsługuje powiadomień', 'Этот браузер не поддерживает уведомления', 'This browser does not support notifications')); return false; }
    if (await Notification.requestPermission() !== 'granted') { toast(L('Powiadomienia są zablokowane w ustawieniach przeglądarki', 'Уведомления запрещены в настройках браузера', 'Notifications are blocked in the browser settings')); return false; }
  }
  let j = {};
  if (!proto) {
    try { const ps = await ntfPush(true); if (!ps) { toast(L('Nie udało się włączyć — odśwież stronę i spróbuj ponownie', 'Не получилось включить — обнови страницу и попробуй снова', 'Could not turn on — reload the page and try again')); return false; } j = ps.toJSON(); }
    catch (x) { toast(L('Nie udało się włączyć powiadomień: ', 'Не удалось включить уведомления: ', 'Could not turn on notifications: ') + (x && x.message || x)); return false; }
  }
  const row = {label: ntfLabel(), endpoint: j.endpoint || null, keys: j.keys || null, lang, enabled: true, last_seen: new Date().toISOString()}, th = ntfThis();
  try {
    if (th) { must(await sb.from('push_devices').update(row).eq('id', th.id)); Object.assign(th, row); }
    else NTF.dev.push(must(await sb.from('push_devices').insert(Object.assign({id: ntfDevId, user_id: me}, row)).select().single()));
  } catch (x) { toast(errText(x)); return false; }
  toast(L('Powiadomienia włączone na tym urządzeniu', 'Уведомления включены на этом устройстве', 'Notifications are on for this device')); return true;
}
async function ntfDevSet(id, on) {
  if (id === ntfDevId && on) return ntfEnable();
  const d = NTF.dev.find(x => x.id === id); if (!d) return;
  must(await sb.from('push_devices').update({enabled: on}).eq('id', id)); d.enabled = on;
  if (id === ntfDevId && !on && !window.__PROTO) try { const s = await ntfPush(false); if (s) await s.unsubscribe(); if (s) { await sb.from('push_devices').update({endpoint: null, keys: null}).eq('id', id); d.endpoint = null; } } catch (x) {}
}
async function ntfPut(k, id, opts) {
  const s = ntfSub(k, id);
  if (s) { must(await sb.from('notify_subs').update({opts}).eq('id', s.id)); s.opts = opts; return; }
  NTF.subs.push(must(await sb.from('notify_subs').insert({id: uuid(), user_id: me, kind: k, target: id, opts}).select().single()));
  if (!ntfThis()) await ntfEnable(); // the first subscription asks this device for notifications (needs the tap)
}
async function ntfDrop(id) { must(await sb.from('notify_subs').delete().eq('id', id)); NTF.subs = NTF.subs.filter(s => s.id !== id); }

// a notification as the phone shows it — preview banner inside the app (prototype, or when the server could not send)
function ntfSample() {
  const L2 = [];
  for (const s of NTF.subs) {
    if (s.kind === 'task') { const r = ntfRec(s.target); if (!r || !ntfLive(s.target)) continue; const nx = ntfNext(s), lead = ntfTimes(r).length ? +s.opts.lead || 0 : 0, at = nx ? nx + lead * 60000 : Date.now();
      L2.push([`${ntfTaskName(r)} · ${recWho(r)}`, lead ? L(`Za ${lead} min, o ${fTime(at)}`, `Через ${lead} мин, в ${fTime(at)}`, `In ${lead} min, at ${fTime(at)}`) : L(`Teraz, ${fTime(at)}`, `Сейчас, ${fTime(at)}`, `Now, ${fTime(at)}`), 'task', s.target]); }
    if (NT_KICON[s.kind] && s.kind !== 'rec') { const nm = ntfName(s.kind, s.target); if (!nm) continue;
      const r = s.kind === 'an' ? recsOf(anById(s.target)).sort((a, b) => b.at - a.at)[0] : s.kind === 'pl' ? recsOfPlace(plById(s.target)).sort((a, b) => b.at - a.at)[0] : D.rec.filter(x => x.sp === s.target).sort((a, b) => b.at - a.at)[0];
      if (r) L2.push([L('Nowy wpis · ', 'Новая запись · ', 'New record · ') + nm, `${recTitle(r)}${r.note ? ': ' + r.note : ''} — ${nameOf(r.by)}`, 'rec', r.id]); }
    if (s.kind === 'once') L2.push([L('Przypomnienie', 'Напоминание', 'Reminder'), s.opts.text + (s.opts.link && ntfName(s.opts.link.k, s.opts.link.id) ? ' · ' + ntfName(s.opts.link.k, s.opts.link.id) : ''), s.opts.link && s.opts.link.k, s.opts.link && s.opts.link.id]);
  }
  return L2.length ? L2[NTF.ti++ % L2.length] : [L('Powiadomienie próbne', 'Пробное уведомление', 'Test notification'), L('Powiadomienia działają na tym urządzeniu', 'Уведомления на этом устройстве работают', 'Notifications work on this device')];
}
function ntfShow([t, b, k, id]) {
  document.querySelector('.ntpush')?.remove();
  const el = document.createElement('div'); el.className = 'ntpush'; el.setAttribute('role', 'status');
  el.innerHTML = `<button><span class="ntapp">${ic('bird', 17)}</span><span class="ntb"><em>${L('Dziennik działu ptaków', 'Журнал отдела птиц', 'Bird department log')} · ${L('teraz', 'сейчас', 'now')}</em><b>${esc(t)}</b><span>${esc(b)}</span></span></button>`;
  el.firstChild.onclick = () => { el.remove(); if (k) ntfOpen(k, id); };
  document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
  setTimeout(() => { el.classList.remove('on'); setTimeout(() => el.remove(), 350); }, 7000);
}

addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () {
    _r(); const app = document.querySelector('#app > .app'); if (st.nsheet && app) app.insertAdjacentHTML('beforeend', ntfSheet());
    if (NTF_OPEN && st.gate === 'app' && !ntfWait) { ntfWait = 1; setTimeout(() => { const l = NTF_OPEN; NTF_OPEN = null; ntfWait = 0; ntfOpen(l[0], l[1]); }, 0); }
    if (st.scr === 'ntf') document.querySelectorAll('.bl-nav [data-scr=more], .pc-rail [data-scr=more]').forEach(b => b.setAttribute('aria-current', 'page'));
  };
  const _g = go; go = function (o) { if (o && o.scr) st.nsheet = null; return _g(o); };
});
// opened from a notification: ?n=<kind>:<id> (also when the app was already open — message from the service worker)
let NTF_OPEN = null, ntfWait = 0;
const ntfLink = u => { try { const q = new URL(u, location.href).searchParams.get('n'); return q && /^(an|pl|sp|rec|task|ntf|feedback|rs):([0-9a-f-]{36})?$/i.test(q) ? q.split(':') : null; } catch (x) { return null; } };
try { NTF_OPEN = ntfLink(location.href); if (NTF_OPEN) history.replaceState(history.state, '', location.pathname + location.hash); } catch (x) {}
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { const l = e.data && e.data.ntfOpen && ntfLink(e.data.ntfOpen); if (l && st.gate === 'app') ntfOpen(l[0], l[1]); else if (l) NTF_OPEN = l; });
addEventListener('popstate', e => { if (!st.nsheet) return; e.stopImmediatePropagation(); st.nsheet = null; history.pushState({v2: 1, nav: navOf()}, ''); render(); });
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-ntf-tw],[data-ntf-ow],[data-ntf-gdel],[data-ntf-task],[data-ntf-lead],[data-ntf-bell],[data-ntf-close],[data-ntf-ev],[data-ntf-once],[data-ntf-del],[data-ntf-dev],[data-ntf-devdel],[data-ntf-enable],[data-ntf-test],[data-ntf-open],[data-ntf-new]');
  if (!b) return; e.preventDefault(); e.stopImmediatePropagation();
  const d = b.dataset;
  if (d.ntfClose) { st.nsheet = null; return render(); }
  if (d.ntfOpen) return ntfOpen(d.ntfOpen, d.id);
  if (d.ntfBell) { st.nsheet = {k: d.ntfBell, id: d.id}; NTD.text = ''; NTD.who = new Set([me]); return render(); }
  if (d.ntfNew) { st.nsheet = {k: 'once', id: ''}; NTD.text = ''; NTD.who = new Set([me]); return render(); }
  if (d.ntfTest) {
    const th = ntfThis();
    if (!window.__PROTO && th && th.endpoint) { // a real push through the server
      const {data, error} = await sb.functions.invoke('notify', {body: {action: 'test', device: th.id}});
      if (!error && data && data.sent) return toast(L('Wysłano — powiadomienie zaraz przyjdzie', 'Отправлено — уведомление сейчас придёт', 'Sent — the notification is on its way'));
      toast(L('Serwer nie wysłał powiadomienia — pokazuję podgląd', 'Сервер не отправил уведомление — показываю пример', 'The server did not send it — showing a preview'));
    } else toast(L('Za 3 sekundy…', 'Через 3 секунды…', 'In 3 seconds…'));
    const smp = ntfSample(); return setTimeout(() => ntfShow(smp), 3000); }
  if (NTF.busy) return; NTF.busy = true;
  try {
    if (d.ntfEnable) await ntfEnable();
    else if (d.ntfTask) { const s = ntfSub('task', d.ntfTask), r = ntfRec(d.ntfTask);
      if (s) { await ntfDrop(s.id); toast(L('Przypomnienia wyłączone', 'Напоминания выключены', 'Reminders off')); }
      else if (r) { await ntfPut('task', r.id, ntfTimes(r).length ? {lead: 15} : {at: '09:00'}); toast(L('Przypomnienia włączone — tylko dla ciebie', 'Напоминания включены — только тебе', 'Reminders on — for you only')); } }
    else if (d.ntfLead != null) { const s = ntfSub('task', d.id); if (s) await ntfPut('task', d.id, Object.assign({}, s.opts, {lead: +d.ntfLead}));
      for (const g of NTF.given.filter(x => x.kind === 'task' && x.target === d.id)) { const o = Object.assign({}, g.opts, {lead: +d.ntfLead}); must(await sb.from('notify_subs').update({opts: o}).eq('id', g.id)); g.opts = o; } }
    else if (d.ntfTw) { const g = ntfGiven('task', d.id, d.ntfTw), r = ntfRec(d.id), s = ntfSub('task', d.id), o = NTF.given.find(x => x.kind === 'task' && x.target === d.id);
      if (g) { await ntfUngive(g.id); toast(nameOf(d.ntfTw) + L(' nie dostanie przypomnień', ' не будет получать напоминания', ' will not get reminders')); }
      else if (r && await ntfGive(d.ntfTw, 'task', r.id, Object.assign({}, (s || o) ? (s || o).opts : ntfTimes(r).length ? {lead: 15} : {at: '09:00'}))) toast(nameOf(d.ntfTw) + L(' dostanie przypomnienia', ' будет получать напоминания', ' will get reminders')); }
    else if (d.ntfOw) { NTD.who = NTD.who || new Set([me]); NTD.who.has(d.ntfOw) ? NTD.who.delete(d.ntfOw) : NTD.who.add(d.ntfOw); }
    else if (d.ntfGdel) { await ntfUngive(d.ntfGdel); toast(L('Usunięto', 'Удалено', 'Deleted')); }
    else if (d.ntfEv) { const n = ntfCtx(b), s = ntfSub(n.k, n.id), ev = new Set((s && s.opts.ev) || []); ev.has(d.ntfEv) ? ev.delete(d.ntfEv) : ev.add(d.ntfEv);
      if (!ev.size) { if (s) await ntfDrop(s.id); } else await ntfPut(n.k, n.id, {ev: NT_EV(n.k).map(x => x[0]).filter(x => ev.has(x))}); }
    else if (d.ntfOnce) { const n = ntfCtx(b), txt = String(($('#ntftext') || {}).value || NTD.text).trim(), at = new Date(`${NTD.date}T${NTD.time || '09:00'}`).getTime();
      if (!txt) toast(L('Napisz, o czym przypomnieć', 'Напиши, о чём напомнить', 'Write what to remind about'));
      else if (!NTD.date || !(at > Date.now())) toast(L('Ten czas już minął', 'Это время уже прошло', 'That time has passed'));
      else if (NTD.who && !NTD.who.size) toast(L('Wybierz, komu przypomnieć', 'Выбери, кому напомнить', 'Choose who to remind'));
      else { const opts = {text: txt, at: new Date(at).toISOString(), link: n.id ? {k: n.k, id: n.id} : null}, who = NTD.who || new Set([me]), others = [...who].filter(u => u !== me);
        if (who.has(me)) { NTF.subs.push(must(await sb.from('notify_subs').insert({id: uuid(), user_id: me, kind: 'once', target: n.id || null, opts}).select().single())); if (!ntfThis()) await ntfEnable(); }
        for (const u of others) await ntfGive(u, 'once', n.id, opts);
        NTD.text = ''; NTD.who = new Set([me]);
        toast(who.has(me) && !others.length ? L('Przypomnę ', 'Напомню ', 'I will remind you ') + ntfWhen(at) : L('Przypomnienie ', 'Напоминание ', 'Reminder ') + ntfWhen(at) + ': ' + [...who].map(u => u === me ? L('ty', 'ты', 'you') : nameOf(u)).join(', '));
        if (n.k === 'once') st.nsheet = null; } }
    else if (d.ntfDel) { await ntfDrop(d.ntfDel); toast(L('Usunięto', 'Удалено', 'Deleted')); }
    else if (d.ntfDev) { const x = NTF.dev.find(v => v.id === d.ntfDev); await ntfDevSet(d.ntfDev, !(x && x.enabled)); }
    else if (d.ntfDevdel) { must(await sb.from('push_devices').delete().eq('id', d.ntfDevdel)); NTF.dev = NTF.dev.filter(v => v.id !== d.ntfDevdel); toast(L('Urządzenie usunięte — nic już na nie nie przyjdzie', 'Устройство удалено — на него больше ничего не придёт', 'Device removed — nothing will arrive there')); }
  } catch (x) { toast(errText(x)); }
  NTF.busy = false; render();
}, true);
document.addEventListener('input', e => { if (e.target.id === 'ntftext') NTD.text = e.target.value; });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset && t.dataset.ntfd) { NTD[t.dataset.ntfd] = t.value; return; }
  if (t.dataset && t.dataset.ntfAt && /^\d\d:\d\d$/.test(t.value)) { const id = t.dataset.ntfAt, s = ntfSub('task', id);
    try { if (s) await ntfPut('task', s.target, Object.assign({}, s.opts, {at: t.value}));
      for (const g of NTF.given.filter(x => x.kind === 'task' && x.target === id)) { const o = Object.assign({}, g.opts, {at: t.value}); must(await sb.from('notify_subs').update({opts: o}).eq('id', g.id)); g.opts = o; } } catch (x) { toast(errText(x)); } setTimeout(render, 0); }
});
// the same «Remind me» inside a task's record card and in the forms that create a task (treatment, observation, feeding)
const _recCardT = recCard;
recCard = function () {
  const h = _recCardT(), id = st.rec; if (!NTF.on || !ntfRec(id)) return h;
  const i = h.indexOf('<div class="scroll">'), j = i < 0 ? -1 : h.indexOf('<div class="sec">', i), b = ntfCardBlock('rec', id);
  if (j >= 0) return h.slice(0, j) + b + h.slice(j);
  const k = h.indexOf('</div><div class="cbar">'); return k >= 0 ? h.slice(0, k) + b + h.slice(k) : h;
};
// before the card's «Dziennik» / «Ostatnie wpisy» section (18.12.2026); without one — at the end of the card's scrolling content
function ntfAtEnd(h, block) {
  if (!block) return h;
  for (const n of [L('Dziennik', 'Журнал', 'Journal'), L('Ostatnie wpisy', 'Последние записи', 'Latest records')]) { const j = h.lastIndexOf(`<div class="sec"><span>${n}</span>`); if (j >= 0) return h.slice(0, j) + block + h.slice(j); }
  const i = h.indexOf('<div class="scroll">'); if (i < 0) return h;
  const re = /<\/?div\b/g; re.lastIndex = i; let d = 0, m;
  while ((m = re.exec(h))) { d += m[0] === '<div' ? 1 : -1; if (!d) return h.slice(0, m.index) + block + h.slice(m.index); }
  return h;
}
const _animalCardN = animalCard; animalCard = function () { const h = _animalCardN(); return anById(st.ani) ? ntfAtEnd(h, ntfCardBlock('an', st.ani)) : h; };
const _placeCardN = placeCard; placeCard = function () { const h = _placeCardN(); return plById(st.plc) ? ntfAtEnd(h, ntfCardBlock('pl', st.plc)) : h; };
const _speciesCardN = speciesCard; speciesCard = function () { const h = _speciesCardN(); return spBy(st.sp) ? ntfAtEnd(h, ntfCardBlock('sp', st.sp)) : h; };
const ntfFormKind = f => !!f && !f.edit && (['tstart', 'watch', 'feed', 'euth'].includes(f.kind) || (f.kind === 'incub' && !!(f.feedDraft && f.feedDraft.enabled)));
const ntfFormTimed = f => ['feed', 'incub'].includes(f.kind) || (Array.isArray(f.fv.times) && f.fv.times.length > 0) || [0, 1, 2].some(i => /^\d{1,2}:\d{2}$/.test(String(f.fv['tm' + i] || '')));
// the reminder block (owner's design, 18.12.2026): one row — a bell and either the names of the people who get the reminder
// («Ja» first, then colleagues; what does not fit ends in «…») or a red «Brak przypomnień»; a chevron like other folding rows.
// Tapped, it opens under itself: everyone who can be added, then the time (o czasie / 15 / 30 min wcześniej, or the hour).
// In a form (f.ntfOpen) and in a task's record card or «⋯» menu (NTF.open, by record id).
function ntfNames(me1, who) { return [...(me1 ? [L('Ja', 'Я', 'Me')] : []), ...[...who].map(u => nameOf(u))].join(', '); }
function ntfFold(key, open, any, names, body, cls, after) {
  const line = any ? `<span class="ntc-names">${esc(names)}</span>` : `<span class="ntc-none">${L('Brak przypomnień', 'Нет напоминаний', 'No reminders')}</span>`;
  return `<div class="ntfbox ntc${cls ? ' ' + cls : ''}${any ? ' on' : ''}${open ? ' open' : ''}"><button type="button" class="ntc-head" data-ntc="${esc(key)}" aria-expanded="${open}" aria-label="${L('Przypomnienia', 'Напоминания', 'Reminders')}"><span class="ntc-ic">${ic('bell', 18, 2.2)}</span>${line}${ic('chev', 16)}</button>${after || ''}${open ? `<div class="ntc-body">${body}</div>` : ''}</div>`;
}
function ntfCompact(f, body, any, sum) {
  return ntfFold('form', !!f.ntfOpen, any, ntfNames(!!(f.ntf || {}).on, new Set((f.ntf || {}).who || [])), body, 'ntform');
}
function ntfFormBlock() {
  const f = F(); if (!NTF.on || !ntfFormKind(f)) return '';
  const o = f.ntf || {}, who = new Set(o.who || []), on = !!o.on, any = on || who.size > 0, timed = ntfFormTimed(f), lead = o.lead ?? 15, each = ({tstart: L('każdego podania', 'каждой подачи', 'each dose'), watch: L('każdej oceny', 'каждой оценки', 'each check')})[f.kind] || L('każdego karmienia', 'каждого кормления', 'each feeding');
  const sum = timed ? (lead ? L(`${lead} min przed `, `за ${lead} мин до `, `${lead} min before `) : L('w chwili ', 'в момент ', 'at ')) + each : L('codziennie o ', 'каждый день в ', 'daily at ') + (o.at || '09:00');
  const meChip = `<button type="button" class="bl-chip phrase" data-ntf-form="1" aria-pressed="${on}">${on ? ic('bell', 14, 2.4) : ''}${L('Ja', 'Мне', 'Me')}</button>`;
  return ntfCompact(f, `${ntfWho('data-ntf-fw', ntfPeople((tgt()[0] && tgt()[0].department) || f.department || 'ptaszarnia'), who, L('Komu', 'Кому', 'Who'), meChip)}
  ${any ? (timed ? `<div class="ntwho"><span>${L('Kiedy', 'Когда', 'When')}</span><div class="bl-chips ntlead">${NT_LEADS().map(([v, t]) => `<button type="button" class="bl-chip phrase" data-ntf-flead="${v}" aria-pressed="${lead === v}">${t}</button>`).join('')}</div></div>`
    : `<label class="ntat"><span>${L('Godzina', 'Время', 'Time')}</span><input type="time" class="inp" data-ntf-fat="1" value="${esc(o.at || '09:00')}"></label>`) : ''}`, any, sum);
}
const ntfIntoForm = h => { const b = ntfFormBlock(), i = h.indexOf('<p class="err" id="ferr"'); return b && i >= 0 ? h.slice(0, i) + b + h.slice(i) : h; };
const _medFormN = medForm; medForm = function () { return ntfIntoForm(_medFormN()); };
const _genericFormN = genericForm; genericForm = function () { return ntfIntoForm(_genericFormN()); };
// after saving: a subscription for each task record the form created (one per animal)
const _addRecordN = addRecord;
addRecord = async function (kind) {
  const f = st.add, o = f && f.ntf, task = !!(o && ntfFormKind(f) && kind === f.kind), want = task && !!o.on, who = task ? [...(o.who || [])] : [], timed = task && ntfFormTimed(f);
  const r = await _addRecordN.apply(this, arguments);
  if (r && task && (kind !== 'incub' || ntfTimes(r).length)) { const opts = timed ? {lead: o.lead ?? 15} : {at: o.at || '09:00'};
    if (want) { try { await ntfPut('task', r.id, opts); } catch (x) {} }
    for (const u of who) await ntfGive(u, 'task', r.id, Object.assign({}, opts)); }
  return r;
};
document.addEventListener('click', e => {
  const h = e.target.closest && e.target.closest('[data-ntc]');
  if (h) { const k = h.dataset.ntc, f0 = F(); if (k.startsWith('task:') || k.startsWith('card:')) { const id = k.slice(5); NTF.open.has(id) ? NTF.open.delete(id) : NTF.open.add(id); }
    else if (f0) f0.ntfOpen = !f0.ntfOpen; else return;
    e.preventDefault(); e.stopImmediatePropagation(); render(); return; }
  const b = e.target.closest && e.target.closest('[data-ntf-form],[data-ntf-flead],[data-ntf-fw]'), f = F(); if (!b || !f) return;
  e.preventDefault(); e.stopImmediatePropagation();
  f.ntf = f.ntf || {lead: 15, at: '09:00'};
  if (b.dataset.ntfForm) f.ntf.on = !f.ntf.on;
  else if (b.dataset.ntfFw) { const w = new Set(f.ntf.who || []); w.has(b.dataset.ntfFw) ? w.delete(b.dataset.ntfFw) : w.add(b.dataset.ntfFw); f.ntf.who = [...w]; }
  else f.ntf.lead = +b.dataset.ntfFlead;
  render();
}, true);
document.addEventListener('change', e => { const t = e.target, f = F(); if (f && f.ntf && f.ntf.on && t.dataset && /^fv\.tm\d$/.test(t.dataset.in || '')) setTimeout(render, 0); });
document.addEventListener('change', e => { const t = e.target, f = F(); if (f && t.dataset && t.dataset.ntfFat && /^\d\d:\d\d$/.test(t.value)) { f.ntf = Object.assign(f.ntf || {}, {at: t.value}); setTimeout(render, 0); } });
// a bell next to the time of a task in «Now» while its reminders are on (the task itself, or «tasks» of the animal's card)
const _taskHTMLN = taskHTML;
taskHTML = function (x) {
  const h = _taskHTMLN(x); if (!NTF.on) return h;
  const m = h.match(/data-trec="([^"]+)"/), id = m && m[1], ca = x.a && ntfSub('an', x.a.id);
  if (!(id && ntfSub('task', id)) && !(ca && (ca.opts.ev || []).includes('task'))) return h;
  return h.replace('<span class="when">', `<span class="when"><i class="ntmark" title="${L('Przypomnienia włączone', 'Напоминания включены', 'Reminders on')}">${ic('bell', 14, 2.4)}</i>`);
};
document.head.insertAdjacentHTML('beforeend', '<style>'
  + '.ntcard .ntfbox,.ntfbox.ntform{gap:10px;padding:12px!important;border-radius:16px;background:var(--card);box-shadow:var(--shadow-card)}'
  + '.ntsum{margin:0 2px;font:500 12.5px/1.35 var(--font-text);color:var(--muted)}.ntfbox .ntwho{padding-top:0}'
  + '.ntwho{display:flex;flex-direction:column;gap:6px;padding:2px 2px 0}.ntwho>span{font:700 11.5px/1.3 var(--font-text);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}.ntwho .bl-chip{min-height:36px}.ntwho .bl-chip .bl-ico{color:inherit}.ntonce .ntwho{margin-top:2px}'
  + '.ntfbox{display:flex;flex-direction:column;gap:8px;margin-top:6px;padding-top:8px;border-top:1px solid var(--line)}'
  + '.ntcard{margin-top:10px}.ntcard .ntfbox,.ntfbox.ntform{margin-top:0;padding-top:0;border-top:0}.ntcard .ntrow{background:var(--card);box-shadow:var(--shadow-card)}.ntfbox.ntform{margin:4px 0 8px}.ntfbox.ntform .ntrow{background:var(--card);box-shadow:var(--shadow-card)}'
  + '.ntrow{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:8px 10px;border:0;border-radius:14px;background:var(--bg);color:var(--ink);text-align:left;cursor:pointer}.ntrow>.bl-ico{color:var(--accent);flex:none}.ntrow>span{flex:1;min-width:0}'
  + '.ntrow b{display:block;font:700 15px/1.2 var(--font-text)}.ntrow small{display:block;margin-top:2px;font:500 12.5px/1.3 var(--font-text);color:var(--muted)}'
  + '.ntsw{flex:none;position:relative;display:block;width:44px;height:26px;border-radius:13px;background:var(--ctl-line);transition:background .15s}.ntsw::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:transform .15s}'
  + '[aria-checked=true]>.ntsw{background:var(--accent)}[aria-checked=true]>.ntsw::after{transform:translateX(18px)}@media (prefers-reduced-motion:reduce){.ntsw,.ntsw::after{transition:none}}'
  + '.ntswb{flex:none;display:flex;align-items:center;justify-content:center;min-width:56px;min-height:48px;padding:0 6px;border:0;background:none;cursor:pointer}'
  + '.ntlead{padding:0 2px}.ntat{display:flex;align-items:center;gap:10px;padding:0 10px}.ntat>span:first-child{font:600 13px/1 var(--font-text);color:var(--muted)}.ntat .clrw{flex:none}.ntat .clrx{display:none!important}.ntat .inp{width:170px;padding-right:12px!important}'
  + '.topbar:has(.ntbell){gap:6px}.topbar:has(.ntbell)>span{min-width:0}.topbar:has(.ntbell) .tbcat{max-width:100%;padding:0 12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block;line-height:37px}'
  + '.ntwarn{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--health-soft);color:var(--ink);font:600 13px/1.3 var(--font-text)}.ntwarn>.bl-ico{color:var(--health);flex:none}.ntwarn span{flex:1}.ntwarn .bl-btn{flex:none;min-height:38px;padding:0 14px}'
  + '.ntmark{display:inline-flex;vertical-align:-2px;margin-right:4px;color:var(--accent)}.ntmark svg path:first-child{fill:currentColor}'
  + '.ntbell.on{color:var(--accent)}.ntbell.on svg path:first-child{fill:currentColor}'
  + '.app>.bl-sheet.ntsheet{z-index:30;overflow-y:auto}.app>.scrim.ntscrim{z-index:29}.ntevs{display:flex;flex-direction:column;gap:6px}.ntsheet .sec{margin:4px 2px 0}.ntsheet .mgrp{margin:0}'
  + '.ntonce{display:flex;flex-direction:column;gap:8px}.ntonce .frow{display:flex;gap:8px;margin:0}.ntonce .frow .inp{flex:1;min-width:0}.ntonce .bl-btn{display:flex;align-items:center;justify-content:center;gap:6px;min-height:46px}'
  + '.ntsub{display:flex;align-items:center;border-top:1px solid var(--line)}.mgrp>.ntsub:first-child,.mgrp>.mrow+.ntsub{border-top:1px solid var(--line)}.mgrp>.ntsub:first-child{border-top:0}'
  + '.ntopen{flex:1;min-width:0;display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 4px 8px 14px;border:0;background:none;color:var(--ink);text-align:left;font:inherit}button.ntopen{cursor:pointer}.ntopen .mt{min-width:0}.ntopen .mt b,.ntopen .mt small{overflow-wrap:anywhere}'
  + '.ntsub .ntdel{flex:none;margin-right:8px}.ntsub.dim .mt,.ntsub.dim .mic2{opacity:.55}.ntme{margin-left:4px;padding:2px 7px;border-radius:8px;background:var(--keep-soft);color:var(--keep);font:700 11px/1.4 var(--font-text);font-style:normal;vertical-align:1px}'
  + '.ntempty{margin:2px 4px 8px;text-align:left}.ntnew{display:flex;align-items:center;justify-content:center;gap:6px;min-height:48px;margin:10px 0 20px}'
  + '.ntpush{position:fixed;left:8px;right:8px;top:calc(8px + env(safe-area-inset-top));z-index:1000;max-width:460px;margin:0 auto;transform:translateY(-140%);transition:transform .32s cubic-bezier(.2,.8,.2,1)}.ntpush.on{transform:none}'
  + '.ntpush button{display:flex;gap:11px;width:100%;padding:12px 14px;border:0;border-radius:20px;background:var(--card);color:var(--ink);box-shadow:0 10px 32px rgba(0,0,0,.28);text-align:left;cursor:pointer}'
  + '.ntapp{flex:none;width:30px;height:30px;border-radius:9px;background:var(--accent);color:var(--on-accent);display:flex;align-items:center;justify-content:center}.ntb{display:flex;flex-direction:column;gap:2px;min-width:0}'
  + '.ntb em{font:500 11.5px/1.2 var(--font-text);font-style:normal;color:var(--muted)}.ntb b{font:700 14.5px/1.25 var(--font-text)}.ntb>span{font:500 13.5px/1.3 var(--font-text);color:var(--ink-2,var(--ink))}'
  + '</style>');
