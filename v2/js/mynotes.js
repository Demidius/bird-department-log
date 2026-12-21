// mynotes.js — private notes and note reminders (owner, 21.12.2026).
// «Notatka» (every category, and in the «+» menu without an animal — the former «Wolny wpis») gets «Tylko dla mnie»: such a note is stored in public.my_notes, which only its author
// can read or change (RLS, admins included; migration 20261221_my_notes.sql). The app loads them next to the records with
// r.mine = 1, so they show in the author's journal, animal card and search like any note (with a lock), and nowhere else:
// no comments, no photos, never in printed documents, reports or CSV exports (see myNoPriv).
// «Przypomnij» (Jutro / Za 3 dni / Za tydzień / date) → f.rem = 'YYYY-MM-DD': from that day the note is a card in «Teraz» of its
// author only (private or not), until «Gotowe» (f.done = time) or «Jutro» (f.rem = tomorrow).
// Loads after euth.js (euDay / euMs) and notes.js (isNoteKind), before main.js.
const MY_KINDS = k => isNoteKind(k) || k === 'dept';
const myEd = f => !f.edit ? null : typeof f.edit === 'object' ? f.edit : D.rec.find(x => x.id === f.edit);
const myRec = d => Object.assign(fromRec(d), {mine: 1, sw: Array.isArray(d.shared_with) ? d.shared_with : []});
// participants of a private note (owner, 21.12.2026): f.sw in the form → column shared_with, never inside f
const mySplit = f => { const o = Object.assign({}, f), sw = Array.isArray(o.sw) ? [...new Set(o.sw)].filter(x => x && x !== me) : null; delete o.sw; return [o, sw]; };
const myWho = r => [me, ...(r.by === me ? r.sw : [r.by, ...r.sw.filter(x => x !== me)])].filter((x, i, a) => x && a.indexOf(x) === i);
D.mine = [];

/* ---------- D.rec without private notes while a document is made ---------- */
let _myAll = D.rec || [], _myHide = 0, _myCut = null;
Object.defineProperty(D, 'rec', {configurable: true, enumerable: true,
  get() { return _myHide ? (_myCut || (_myCut = _myAll.filter(r => !r.mine))) : _myAll; },
  set(v) { _myAll = v; _myCut = null; }});
const myNoPriv = fn => function (...a) {
  if (!_myHide++) _myCut = null;
  let out; try { out = fn.apply(this, a); } catch (e) { _myHide--; throw e; }
  if (out && typeof out.then === 'function') return out.finally(() => { _myHide--; });
  _myHide--; return out;
};
addEventListener('DOMContentLoaded', () => {
  for (const n of ['anDoc', 'crsDoc', 'euDoc', 'logDoc', 'spDoc', 'collectionDoc', 'csvExport', 'expRows'])
    if (typeof window[n] === 'function') window[n] = myNoPriv(window[n]);
});

/* ---------- loading and saving ---------- */
const _ldRecMy = LOAD.records;
LOAD.records = async () => { await _ldRecMy(); D.rec = D.rec.concat(D.mine); };
LOAD.my_notes = async () => {
  try { D.mine = (await fetchAll('my_notes', 'event_at')).map(myRec); } catch (e) { D.mine = []; }
  D.rec = D.rec.filter(r => !r.mine).concat(D.mine);
};
const myPut = x => { for (const l of [D.rec, D.mine]) { const i = l.findIndex(y => y.id === x.id); if (i >= 0) l[i] = x; else l.push(x); } return x; };
const _addRecordMy = addRecord;
addRecord = async function (kind, bird, sp, f, note, at, id = uuid(), department) {
  if (!(f && f.priv)) return _addRecordMy.apply(this, arguments);
  const target = f.place ? plByName(f.place) : anByName(bird), [g, sw] = mySplit(f);
  const row = {id, department: department || target?.department || null, type: 'obs', species_id: sp || null, bird: bird || '—',
    event_at: new Date(at || Date.now()).toISOString(), f: Object.assign({k: kind}, g, {priv: 1}), note: note || '', created_by: me, shared_with: sw || []};
  return myPut(myRec(must(await sb.from('my_notes').insert(row).select().single())));
};
const _updateRecordMy = updateRecord;
updateRecord = async function (r, f, note, at) {
  if (!r || !r.mine) return _updateRecordMy.apply(this, arguments);
  const [g, sw] = mySplit(f);
  const row = {f: Object.assign({k: r.k}, g, {priv: 1}), note: note ?? r.note, event_at: new Date(at || r.at).toISOString()};
  if (sw) row.shared_with = sw;
  return myPut(myRec(must(await sb.from('my_notes').update(row).eq('id', r.id).select().single())));
};
const _dropRecordMy = dropRecord;
dropRecord = async function (id) {
  const r = D.rec.find(x => x.id === id); if (!r || !r.mine) return _dropRecordMy.apply(this, arguments);
  must(await sb.from('my_notes').delete().eq('id', id));
  D.rec = D.rec.filter(x => x.id !== id); D.mine = D.mine.filter(x => x.id !== id);
};

/* ---------- the form ---------- */
const myRemTxt = s => { const d = euMs(s); return d === today0() ? L('dziś', 'сегодня', 'today') : d === today0() + DAY ? L('jutro', 'завтра', 'tomorrow') : fDay(d); };
// Compact (owner, 21.12.2026): «Opis» first, then one row of buttons — «Temat» (department note), «Tylko ja / Wszyscy» (one tap),
// «Przypomnij» — «Temat» and «Przypomnij» open their options under the row (f.myOpen), a choice closes them.
const myIsPriv = f => { const src = myEd(f); return src ? !!src.mine : !!f.fv.priv; };
let myRem = {btn: '', panel: ''};
function myRow(topicEl, repEl) {
  const f = F(), v = f.fv, src = myEd(f), priv = myIsPriv(f), open = f.myOpen || '';
  if (src && src.mine && v.sw === undefined) v.sw = (src.sw || []).slice();
  const sw = (v.sw || []).filter(x => x !== me), swNames = sw.map(nameOf).filter(Boolean);
  const k = v.kind, tname = f.kind === 'dept' && k != null && k !== DEPT_OTHER ? OPT.dept()[k] : '';
  const remTxt = v.rem ? myRemTxt(v.rem) : v.rep ? L('co tydzień', 'каждую неделю', 'weekly') : '';
  const btn = (attr, on, icon, txt, exp) => `<button type="button" class="bl-btn myopt${on ? ' on' : ''}" ${attr}${exp == null ? '' : ` aria-expanded="${exp}"`}>${ic(icon, 16, 2.2)}<span>${esc(txt)}</span></button>`;
  const row = `<div class="myrow">`
    + (topicEl ? btn('data-myopen="topic"', !!tname, 'tag', tname || L('Temat', 'Тема', 'Topic'), open === 'topic') : '')
    + (src ? btn('disabled', priv, priv ? 'lock' : 'unlock', priv ? (sw.length ? L('Wybrane osoby', 'Выбранные люди', 'Chosen people') : L('Tylko ja', 'Только я', 'Only me')) : L('Wszyscy', 'Все', 'Everyone'))
      : btn(`data-myp="${priv ? 0 : 1}" aria-pressed="${priv}" title="${priv ? L('Widzisz tylko Ty — także nie trafi do raportów i wydruków', 'Видишь только ты — не попадёт и в отчёты, и в печать', 'Only you see it — not in reports or printouts either') : L('Widzą wszyscy w dziale', 'Видят все в отделе', 'Everyone in the department sees it')}"`, priv, priv ? 'lock' : 'unlock', priv ? (sw.length ? L('Wybrane osoby', 'Выбранные люди', 'Chosen people') : L('Tylko ja', 'Только я', 'Only me')) : L('Wszyscy', 'Все', 'Everyone')))
    + (priv && (!src || src.by === me) ? btn('data-myopen="who"', !!sw.length, 'users', sw.length ? (swNames.length > 2 ? swNames.slice(0, 2).join(', ') + ' +' + (swNames.length - 2) : swNames.join(', ')) : L('Dodaj osoby', 'Добавить людей', 'Add people'), open === 'who') : '')
    + `</div>`;
  // «Przypomnij» sits in the time row (owner, 21.12.2026): see myCompact
  myRem = {btn: btn('data-myopen="rem"', !!remTxt, 'clock', remTxt || L('Przypomnij', 'Напомнить', 'Remind'), open === 'rem'), panel: ''};
  let panel = '';
  if (open === 'topic' && topicEl) panel = topicEl.outerHTML;
  if (open === 'who' && priv) {
    const ppl = staffList().filter(p => p.id !== me);
    panel = `<div class="bl-field"><span>${L('Kto jeszcze widzi tę notatkę', 'Кто ещё видит эту заметку', 'Who else sees this note')}</span><div class="bl-chips mywho">${ppl.map(p => `<button type="button" class="bl-chip phrase" data-mysw="${esc(p.id)}" aria-pressed="${sw.includes(p.id)}">${esc(p.display_name || p.login)}</button>`).join('') || `<p class="tip">${L('Brak innych osób', 'Других людей нет', 'Nobody else')}</p>`}</div></div>`;
  }
  if (open === 'rem') {
    const chip = (n, t) => `<button type="button" class="bl-chip phrase" data-myrem="${n}" aria-pressed="${n === '' ? !v.rem : v.rem === euDay(+n)}">${t}</button>`;
    const other = v.rem && ![1, 3, 7].some(n => v.rem === euDay(n)) ? v.rem : '';
    myRem.panel = `<div class="bl-field"><span>${L('Przypomnij mi w «Teraz»', 'Напомнить мне в «Сейчас»', 'Remind me in «Now»')}</span><div class="bl-chips myrems">${chip('', L('Nie', 'Нет', 'No'))}${chip('1', L('Jutro', 'Завтра', 'Tomorrow'))}${chip('3', L('Za 3 dni', 'Через 3 дня', 'In 3 days'))}${chip('7', L('Za tydzień', 'Через неделю', 'In a week'))}`
      + `<input type="date" class="inp eudate${other ? ' on' : ''}" data-myremd="1" min="${euDay(1)}" value="${esc(other)}" aria-label="${L('Inna data', 'Другая дата', 'Another date')}"></div></div>` + (repEl ? repEl.outerHTML : '');
  }
  return `<section class="arrcard myopts">` + row + (panel ? `<div class="mypanel">${panel}</div>` : '')
    + (priv ? `<p class="tip mytip">${ic('lock', 12, 2.4)}${sw.length ? L('Widzą tylko: Ty, ', 'Видят только: ты, ', 'Only: you, ') + esc(swNames.join(', ')) + L(' — nie trafi do raportów ani wydruków', ' — не попадёт в отчёты и печать', ' — not in reports or printouts') : L('Widzisz tylko Ty — nie trafi do raportów ani wydruków', 'Видишь только ты — не попадёт в отчёты и печать', 'Only you see it — not in reports or printouts')}</p>` : '') + `</section>`;
}
// rebuilds the form: «Opis» (department note: moved to the top), the row (+ panel) after it; the topic chips and «co tydzień» leave
// the form for their panels; the topic's own fields stay below
function myCompact(h, dept) {
  const t = document.createElement('template'); t.innerHTML = h;
  const body = t.content.querySelector('.formbody'); if (!body) return h;
  const kids = [...body.children], opis = kids.find(e => e.matches('label.bl-field') && e.querySelector('[data-in="note"]'));
  if (!opis) return h;
  const topic = dept ? kids.find(e => e.querySelector && e.querySelector('[data-fv="kind"]')) : null, rep = dept ? body.querySelector('[data-fv="rep"]') : null;
  if (topic) topic.remove(); if (rep) rep.remove();
  if (dept) body.insertBefore(opis, body.firstChild);
  opis.insertAdjacentHTML('afterend', myRow(topic, rep));
  const wp = body.querySelector('[data-fphoto]'); if (myIsPriv(F()) && wp) { const t2 = document.createElement('template'); t2.innerHTML = whenPhoto(true); const old = wp.closest('.bl-row'); if (old && t2.content.firstElementChild) old.replaceWith(t2.content.firstElementChild); }
  // the time row gets «Przypomnij»; its options open under it, in the same frame
  const at = body.querySelector('[data-atpick],[data-showat],[data-in="at"]'), trow = at && at.closest('.bl-row');
  if (trow && myRem.btn) {
    trow.classList.add('mytrow'); const cell = [...trow.children].find(e => e.contains(at)) || at; cell.insertAdjacentHTML('afterend', myRem.btn);
    const sec = document.createElement('section'); sec.className = 'arrcard myopts mytime'; trow.before(sec); sec.append(trow);
    if (myRem.panel) sec.insertAdjacentHTML('beforeend', `<div class="mypanel">${myRem.panel}</div>`);
  } else if (myRem.btn) { const row = body.querySelector('.myrow'); if (row) { row.insertAdjacentHTML('beforeend', myRem.btn); if (myRem.panel) row.insertAdjacentHTML('afterend', `<div class="mypanel">${myRem.panel}</div>`); } }
  return t.innerHTML;
}
const myFormOk = f => f && canWrite() && !(myEd(f) && myEd(f).by !== me);
const _genericFormMy = genericForm;
genericForm = function () {
  const f = F(), h = _genericFormMy.apply(this, arguments);
  return f && MY_KINDS(f.kind) && myFormOk(f) ? myCompact(h, false) : h;
};
// «Notatka» in the «+» menu (owner, 21.12.2026): the former «Wolny wpis» (kind 'dept', no animal) with its topics
// (Gospodarka, Deratyzacja, Dostawa, Awaria, Pogoda, Inne) plus «Kto widzi» / «Przypomnij mi». From the menu f.mnote = 1 (not f.nt — that one means «no time»): private by
// default; picking a topic other than «Inne» switches it to «Wszyscy» until the user touches the switch.
const _freeFormMy = freeForm;
freeForm = function () {
  const f = F(), h = _freeFormMy.apply(this, arguments);
  return myFormOk(f) ? myCompact(h, true) : h;
};
const _recTitleMy = recTitle;
recTitle = function (r) { return r && r.k === 'dept' && r.f && (r.f.kind == null || r.f.kind === DEPT_OTHER) ? L('Notatka', 'Заметка', 'Note') : _recTitleMy.apply(this, arguments); };
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-fv="kind"]'), f = F();
  if (!b || !f || f.kind !== 'dept') return;
  if (f.myOpen === 'topic') setTimeout(() => { if (F() === f) { f.myOpen = null; render(); } }, 0);
  if (!f.fv.mnote || f.edit || f.myTouched) return;
  setTimeout(() => { const g = F(); if (g !== f) return; const k = f.fv.kind; if (k != null && k !== DEPT_OTHER) delete f.fv.priv; else f.fv.priv = 1; render(); }, 0);
});
const _saveFormMy = saveForm;
saveForm = function () {
  const f = F();
  if (f && MY_KINDS(f.kind)) {
    if (f.fv.priv) { if (!String(f.note || '').trim()) { f.err = L('Dodaj opis', 'Добавь описание', 'Add a description'); return render(); } f.files = []; }
    else { delete f.fv.priv; delete f.fv.sw; }
    if (!f.fv.rem) delete f.fv.rem;
    else if (f.edit) { const src = myEd(f); if (src && src.f.rem !== f.fv.rem) delete f.fv.done; }
  }
  return _saveFormMy.apply(this, arguments);
};

/* ---------- «Teraz» ---------- */
const myDue = () => D.rec.filter(r => (r.by === me || (r.mine && r.sw.includes(me))) && r.f && r.f.rem && !r.f.done && euMs(r.f.rem) <= today0()).sort((a, b) => euMs(a.f.rem) - euMs(b.f.rem));
const _taskCardsMy = taskCards;
taskCards = function () {
  const T = myDue().map(r => { const a = r.f.place || r.k === 'dept' ? null : anByName(r.bird), late = euMs(r.f.rem) < today0();
    return {id: 'm' + r.id, g: kGroup(r.k), i: r.mine ? 'lock' : 'pen', a, bird: r.k === 'dept' ? '' : r.f.place || r.bird, who: r.k === 'dept' ? L('Notatka', 'Заметка', 'Note') : '', sp: r.sp, myn: r, rec: r.id, late, need: true,
      what: (r.mine ? (r.by === me ? L('Moja notatka', 'Моя заметка', 'My note') : L('Notatka od ', 'Заметка от ', 'Note from ') + nameOf(r.by)) : L('Notatka', 'Заметка', 'Note')) + ' · ' + L('przypomnienie', 'напоминание', 'reminder'),
      meta: r.note, meta2: fDay(r.at) + (late ? ' · ' + L('przypomnienie od ', 'напоминание с ', 'reminder since ') + fDay(euMs(r.f.rem)) : ''),
      actions: `<div class="euacts"><button class="bl-btn solid" data-mydone="${esc(r.id)}">${ic('check', 17, 2.4)}${L('Gotowe', 'Готово', 'Done')}</button>`
        + `<button class="bl-btn" data-mymove="${esc(r.id)}">${ic('clock', 17)}${L('Przypomnij jutro', 'Напомнить завтра', 'Remind tomorrow')}</button></div>`}; });
  return T.concat(_taskCardsMy.apply(this, arguments));
};
const _taskHTMLMy = taskHTML;
taskHTML = function (x) {
  let h = _taskHTMLMy(x); if (!x.myn) return h;
  h = h.replace('class="bl-task ', `class="bl-task plt mynt${x.late ? ' plate' : ''} `);
  if (x.meta2) { const i = h.indexOf('<span class="meta">'), j = i < 0 ? -1 : h.indexOf('</span>', i); if (j >= 0) h = h.slice(0, j + 7) + `<span class="meta">${esc(x.meta2)}</span>` + h.slice(j + 7); }
  return h;
};

/* ---------- the journal and the record ---------- */
const _recHTMLMy = recHTML;
recHTML = function (r) {
  const h = _recHTMLMy.apply(this, arguments); if (!r || !r.mine) return h;
  return h.replace('</b>', ` <i class="mylk" title="${L('Tylko dla mnie', 'Только для меня', 'Only me')}">${ic('lock', 12, 2.4)}</i></b>`);
};
const _recDetailsMy = recDetails;
recDetails = function (r) {
  const out = _recDetailsMy.apply(this, arguments);
  if (r && r.mine) out.push([L('Kto widzi', 'Кто видит', 'Who sees it'), r.sw.length ? myWho(r).map(x => x === me ? L('Ty', 'Ты', 'You') : nameOf(x)).join(', ') : L('Tylko Ty', 'Только ты', 'Only you')]);
  if (r && r.f && r.f.rem && r.by === me) out.push([L('Przypomnienie', 'Напоминание', 'Reminder'), r.f.done ? L('zrobione ', 'сделано ', 'done ') + fDay(r.f.done) : myRemTxt(r.f.rem)]);
  return out;
};
const _recCardMy = recCard;
recCard = function () {
  const r = D.rec.find(x => x.id === st.rec); if (!r || !r.mine) return _recCardMy.apply(this, arguments);
  const was = commentsOn; commentsOn = false; let h;
  try { h = _recCardMy.apply(this, arguments); } finally { commentsOn = was; }
  const box = `<p class="mybanner">${ic('lock', 16, 2.2)}${r.sw.length ? L('Prywatna — widzą tylko: ', 'Приватная — видят только: ', 'Private — only: ') + esc(myWho(r).map(x => x === me ? L('Ty', 'ты', 'you') : nameOf(x)).join(', ')) : L('Tylko dla Ciebie — nikt inny tego nie widzi', 'Только для тебя — больше никто этого не видит', 'Only for you — nobody else sees this')}</p>`;
  const i = h.indexOf('<div class="scroll">'); if (i < 0) return h;
  const j = h.indexOf('>', i) + 1; return h.slice(0, j) + box + h.slice(j);
};

/* ---------- clicks ---------- */
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-myp],[data-myrem],[data-mydone],[data-mymove],[data-myopen],[data-mysw]'); if (!b) return;
  e.preventDefault(); e.stopPropagation(); const d = b.dataset;
  if (d.myopen) { const f = F(); if (f) { f.myOpen = f.myOpen === d.myopen ? null : d.myopen; render(); } return; }
  if (d.mysw) { const f = F(); if (f) { const l = new Set(f.fv.sw || []); l.has(d.mysw) ? l.delete(d.mysw) : l.add(d.mysw); f.fv.sw = [...l]; render(); } return; }
  if (d.myp != null) { const f = F(); if (f) { f.myTouched = 1; if (d.myp === '1') f.fv.priv = 1; else delete f.fv.priv; render(); } return; }
  if (d.myrem != null) { const f = F(); if (f) { if (d.myrem === '') delete f.fv.rem; else f.fv.rem = euDay(+d.myrem); f.myOpen = null; render(); } return; }
  const r = D.rec.find(x => x.id === (d.mydone || d.mymove)); if (!r) return;
  const f = Object.assign({}, r.f); delete f.k;
  if (d.mydone) f.done = Date.now(); else f.rem = euDay(1);
  try { if (r.mine) myPut(myRec(must(await sb.rpc('my_note_remind', {p_id: r.id, p_done: !!d.mydone})))); else await updateRecord(r, f, r.note, r.at); toast(d.mydone ? L('Zrobione', 'Сделано', 'Done') : L('Przypomnę jutro', 'Напомню завтра', 'I will remind you tomorrow')); } catch (x) { toast(errText(x)); }
  render();
}, true);
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.myremd) return;
  const f = F(); if (!f) return; if (t.value) { f.fv.rem = t.value; f.myOpen = null; } else delete f.fv.rem; render();
});
document.head.insertAdjacentHTML('beforeend', '<style>'
  + '.myrow{display:flex;flex-wrap:wrap;gap:6px}.myopt{flex:1 1 auto;min-width:0;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 12px;white-space:nowrap}.myopt>span{overflow:hidden;text-overflow:ellipsis}.myopt[aria-expanded=true]{box-shadow:inset 0 0 0 2px var(--ink)}'
  + '.myopt.on{background:color-mix(in srgb,var(--accent) 14%,var(--card));color:var(--accent);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--accent) 45%,transparent)}.myopt[disabled]{opacity:1}'
  + '.arrcard.myopts{display:flex;flex-direction:column;gap:10px}.bl-row.mytrow{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px}.mytrow>*{min-width:0;width:auto!important;margin:0!important}.mytrow .atwrap{display:flex}.mytrow .atwrap>.atbtn{flex:1;min-width:0}.arrcard.myopts>*{padding:0!important;background:none!important;border-radius:0!important}.mypanel{display:flex;flex-direction:column;gap:10px;padding-top:2px}.mypanel .bl-field{margin:0;padding:0;background:none;box-shadow:none}.mytip{display:flex;align-items:center;gap:5px;margin:0 2px}'
  + '.bl-chips.mywho{flex-wrap:wrap}.bl-chips.myrems{align-items:center;width:100%;max-width:100%;min-width:0;box-sizing:border-box;flex-wrap:wrap!important;overflow:visible!important}.myrems>span:has(.eudate),.myrems>.eudate{flex:0 0 170px}.myrems .eudate{width:100%}.mylock-st{display:flex;align-items:center;gap:6px;margin:0;font-weight:700}'
  + '.mylk{display:inline-flex;vertical-align:-1px;margin-left:4px;color:var(--muted,#8a968f);font-style:normal}'
  + '.mybanner{display:flex;align-items:center;gap:8px;margin:0 0 12px;padding:10px 12px;border-radius:14px;background:var(--card);box-shadow:var(--shadow-card);font-weight:700}'
  + '.bl-task.mynt .euacts{grid-column:1/-1}'
  + '</style>');
// a private note has no reminder row for colleagues (notify.js): they could not open it
addEventListener('DOMContentLoaded', () => {
  if (typeof ntfCardBlock !== 'function') return;
  const _ntfCardBlockMy = ntfCardBlock;
  ntfCardBlock = function (k, id) { const r = k === 'rec' && D.rec.find(x => x.id === id); return r && r.mine ? '' : _ntfCardBlockMy.apply(this, arguments); };
});
