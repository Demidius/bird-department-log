// Shared app feedback. Fetch on entry, independently of journal sync.
(() => {
  const title = () => L('Zgłoszenia','Обращения','Feedback');
  const kinds = () => ({
    idea:L('Propozycja','Предложение','Suggestion'),
    bug:L('Błąd','Ошибка','Bug report'),
    question:L('Pytanie','Вопрос','Question')
  });
  const statuses = () => ({
    new:L('Do rozpatrzenia','Не рассмотрена','Pending review'),
    working:L('W trakcie','В работе','In progress'),
    done:L('Zrealizowane','Исполнена','Completed'),
    rejected:L('Odrzucone','Отклонена','Rejected')
  });
  const statusLabel = () => L('Status','Статус','Status');
  const remove = () => L('Usuń','Удалить','Delete');
  const send = () => L('Wyślij','Отправить','Send');
  const refresh = () => L('Odśwież','Обновить','Refresh');
  // «Więcej»: the row shows how many feedback items and comments by others appeared since this user last opened «Zgłoszenia»
  // (counted at most every 2 minutes while «Więcej» is shown).
  const UNSEEN = window.FB_UNSEEN = {n: 0, at: 0, user: null, busy: false};
  async function countUnseen() {
    if (UNSEEN.busy || (UNSEEN.user === me && Date.now() - UNSEEN.at < 120000)) return;
    UNSEEN.busy = true; UNSEEN.at = Date.now(); UNSEEN.user = me;
    try {
      const seen = +(store.get('v2fb-seen-' + (me || '')) || 0), [t, c] = await Promise.all(['feedback_tasks','feedback_comments'].map(x => fetchAll(x,'id')));
      const n = [...t, ...c].filter(r => r.created_by !== me && Date.parse(r.created_at) > seen).length;
      if (n !== UNSEEN.n) { UNSEEN.n = n; if (st.scr === 'more' && st.gate === 'app') render(); }
    } catch (x) {} finally { UNSEEN.busy = false; }
  }
  const more = moreScreen;
  moreScreen = function () {
    const html = more(), i = html.indexOf('data-scr="qrlist"');
    if (i < 0) return html;
    setTimeout(countUnseen, 0);
    const end = html.indexOf('</button>',i)+9, n = UNSEEN.user === me ? UNSEEN.n : 0;
    return html.slice(0,end) + `<button class="mrow" data-scr="feedback"><span class="mic2">${ic('chat',20)}</span><span class="mt"><b>${title()}</b><small>${L('propozycje, błędy, pytania','предложения, ошибки, вопросы','suggestions, bugs, questions')}</small></span>${n ? `<em class="fb-unseen">${n} ${L('nowe','новых','new')}</em>` : ''}<span class="chev">${ic('chev',16)}</span></button>` + html.slice(end);
  };

  let state, entered = false;
  function paint(s) {
    if (s === state && me === s.user && st.scr === 'feedback' && st.gate === 'app') render();
  }
  async function load(s) {
    const version = ++s.version;
    s.loading = true;
    try {
      const [tasks, replies] = await Promise.all(['feedback_tasks','feedback_comments'].map(t => fetchAll(t,'id')));
      if (s.version !== version) return;
      const threads = new Map(tasks.map(t => [t.id,[]]));
      replies.sort(byDate).forEach(c => threads.get(c.task_id)?.push(c));
      s.tasks = tasks;
      s.threads = threads;
      s.failed = false;
    } catch {
      if (s.version === version) s.failed = true;
    } finally {
      if (s.version === version) { s.loading = false; paint(s); }
    }
  }
  const byDate = (a,b) => Date.parse(a.created_at)-Date.parse(b.created_at);
  // design: like the rest of the app — kind chips with icons, status chips with counts, a segmented sort, cards with a badge,
  // comments like record comments, dictation. «nowe» marks what appeared since this user last opened the screen.
  const SVG = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const KIC = {idea: SVG('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V17h5.2v-1.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>'),
    bug: SVG('<path d="M8 8a4 4 0 0 1 8 0v1H8zM7 9h10v5a5 5 0 0 1-10 0zM12 9v10M3 13h4M17 13h4M4 7l3 2M20 7l-3 2M4 19l3-2M20 19l-3-2"/>'),
    question: SVG('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01"/>')};
  const KG = {idea: 'keep', bug: 'health', question: 'obs'};
  const SG = {new: 'breed', working: 'obs', done: 'keep', rejected: 'health'};
  const seenKey = () => 'v2fb-seen-' + (me || '');
  const ini = n => String(n || '?').split(/[ .]/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const when = t => { const ms = Date.parse(t.created_at); return `${relDay(ms)} ${fTime(ms)}`; };
  const isNew = (s,r) => r.created_by !== me && Date.parse(r.created_at) > s.seen;
  function editor(s,id) {
    const task = id === 'task', label = task ? L('Opisz propozycję, błąd lub pytanie…','Опиши предложение, ошибку или вопрос…','Describe the suggestion, bug or question…') : L('Dodaj komentarz…','Добавить комментарий…','Add a comment…');
    const kindsRow = task ? `<div class="bl-field"><span>${L('Typ','Тип','Type')}</span><div class="bl-chips">${Object.entries(kinds()).map(([k,t]) => `<button type="button" class="bl-chip g-${KG[k]}" data-fb-kind="${k}" aria-pressed="${s.kind===k}">${KIC[k]}${t}</button>`).join('')}</div></div>` : '';
    return `<form data-feedback="${id}" class="${task?'fb-form':'fb-reply'}">${kindsRow}
      <div class="bl-text"><textarea required id="fb-text-${id}" rows="${task?4:2}" maxlength="${task?4000:2000}" aria-label="${label}" placeholder="${label}" ${s.busy?'disabled':''}>${esc(s.drafts[id]||'')}</textarea>${typeof micBtn==='function'?micBtn('fb-text-'+id):''}</div>
      <div class="fb-acts">${task?`<button type="button" class="bl-btn" data-fb-add>${L('Anuluj','Отмена','Cancel')}</button>`:''}<button class="bl-btn solid" ${s.busy?'disabled':''}>${send()}</button></div></form>`;
  }
  function card(s,t) {
    const id = esc(t.id), open = s.open === t.id, replies = s.threads.get(t.id) || [], fresh = isNew(s,t), freshC = replies.filter(c => isNew(s,c)).length;
    return `<article class="fb-card g-${KG[t.kind]}${open?' open':''}">
      <button class="fb-row" data-thread="${id}" aria-expanded="${open}">
        <span class="bl-badge sm">${KIC[t.kind]}</span>
        <span class="fb-main"><span class="fb-line"><b>${kinds()[t.kind]}</b><span class="fb-tag g-${SG[t.status]}">${statuses()[t.status]}</span>${fresh?`<em class="nw">${L('nowe','новое','new')}</em>`:''}</span>
        <span class="fb-body">${esc(t.body)}</span>
        <span class="fb-meta">${esc(t.created_by ? nameOf(t.created_by) : '…')} · ${esc(when(t))}<span class="fb-cnt${freshC?' hasnew':''}">${ic('chat',14)}${replies.length}${freshC?` <i>+${freshC}</i>`:''}</span></span></span>
        <span class="fb-chev">${ic('chev',16)}</span>
      </button>
      ${open ? `<div class="fb-panel">
        ${isAdmin()?`<div class="bl-field"><span>${statusLabel()}</span><div class="bl-chips">${Object.entries(statuses()).map(([k,v]) => `<button type="button" class="bl-chip g-${SG[k]}" data-fb-status="${k}" aria-pressed="${t.status===k}" ${s.busy?'disabled':''}>${v}</button>`).join('')}</div></div>`:''}
        ${replies.length?`<div class="fb-thread">${replies.map(c => `<div class="cmt"><span class="bl-av sm2">${esc(ini(nameOf(c.created_by)))}</span><div><p class="ch"><b>${esc(c.created_by ? nameOf(c.created_by) : '…')}</b> <span>${esc(when(c))}</span>${isNew(s,c)?` <em class="nw">${L('nowy','новый','new')}</em>`:''}</p><p class="ct">${esc(c.body)}</p></div></div>`).join('')}</div>`:''}
        ${canWrite()?editor(s,t.id):''}
        ${canWrite() && t.created_by===me?`<button type="button" class="bl-btn danger fb-del" data-fb-delete="${id}" ${s.busy?'disabled':''}>${ic('x',16)}${L('Usuń zgłoszenie','Удалить обращение','Delete feedback')}</button>`:''}
      </div>` : ''}
    </article>`;
  }
  function screen() {
    if (!state || state.user !== me) state = {user:me,version:0,tasks:[],threads:new Map(),drafts:{},filter:'',sort:'desc',kind:'',seen:+(store.get(seenKey())||0)};
    const s = state;
    if (!entered) { entered = true; s.seen = +(store.get(seenKey())||0); load(s).then(() => { store.set(seenKey(), String(Date.now())); UNSEEN.n = 0; }); }
    const order = Object.keys(statuses());
    const rows = s.tasks.filter(t => !s.filter || t.status===s.filter).sort((a,b) => {
      if (s.sort==='status') return order.indexOf(a.status)-order.indexOf(b.status) || byDate(b,a);
      return s.sort==='asc'?byDate(a,b):byDate(b,a);
    });
    const cnt = k => s.tasks.filter(t => !k || t.status===k).length;
    const sorts = {desc:L('Najnowsze','Новые','Newest'),asc:L('Najstarsze','Старые','Oldest'),status:L('Status','Статус','Status')};
    const chips = [['', L('Wszystkie','Все','All')], ...Object.entries(statuses())].map(([k,v]) => `<button type="button" class="bl-chip${k?' g-'+SG[k]:''}" data-fb-filter="${k}" aria-pressed="${s.filter===k}">${v} <span class="cn">${cnt(k)}</span></button>`).join('');
    return topbar(title(),`<button class="bl-x" data-fb-refresh aria-label="${refresh()}" ${s.loading?'disabled':''}>${ic('sync',18,2.2)}</button>`)+`<div class="scroll"><div class="fb">
      ${canWrite() ? (s.add ? `<div class="fb-create">${editor(s,'task')}</div>` : `<button class="bl-btn wide fb-newbtn" data-fb-add>${ic('plus',18)}${L('Nowe zgłoszenie','Новое обращение','New feedback')}</button>`) : ''}
      <p class="tip fb-tip">${L('Propozycje, błędy i pytania dotyczące aplikacji — widzą je wszyscy, odpowiada administrator.','Предложения, ошибки и вопросы по приложению — их видят все, отвечает администратор.','Suggestions, bugs and questions about the app — everyone sees them, the administrator answers.')}</p>
      <div class="chiprow fb-chips"><div class="bl-chips nowrap">${chips}</div></div>
      <div class="bl-seg three fb-sort">${Object.entries(sorts).map(([k,v]) => `<button type="button" data-fb-sort="${k}" aria-pressed="${s.sort===k}">${v}</button>`).join('')}</div>
      ${s.failed?`<p class="err" role="alert">${L('Nie udało się odświeżyć','Не удалось обновить','Refresh failed')}</p>`:''}
      <div class="fb-list">${rows.map(t => card(s,t)).join('') || (s.failed?'':`<div class="emptyx">${ic('chat',28)}<b>${s.loading?'…':s.filter?L('Brak zgłoszeń z tym statusem','Нет обращений с этим статусом','No feedback with this status'):L('Brak zgłoszeń','Пока нет обращений','No feedback yet')}</b>${!s.loading&&!s.filter&&canWrite()?`<p>${L('Masz pomysł albo coś nie działa? Napisz — to pomoże ulepszyć aplikację.','Есть идея или что-то не работает? Напиши — это поможет улучшить приложение.','Have an idea or something is broken? Write — it helps improve the app.')}</p>`:''}</div>`)}</div>
      </div></div>`;
  }
  const previous = nowScreen;
  nowScreen = function () { return st.scr==='feedback'?screen():previous(); };
  addEventListener('DOMContentLoaded', () => {
    const old = render;
    render = function () {
      if (st.gate!=='app' || st.scr!=='feedback') entered = false;
      if (st.gate!=='app') state = null;
      old();
      if (entered) document.querySelectorAll('.bl-nav [data-scr=more],.pc-rail [data-scr=more]').forEach(b=>b.setAttribute('aria-current','page'));
    };
  });

  async function save(s,query,after) {
    if (s.busy || state!==s || s.user!==me) return;
    s.busy = true;
    paint(s);
    try {
      must(await query.select('id').single());
      after();
      await load(s);
    } catch {
      toast(L('Nie udało się zapisać','Не удалось сохранить','Could not save'));
    } finally { s.busy = false; paint(s); }
  }
  document.addEventListener('input',e => {
    const form = e.target.closest('form[data-feedback]');
    if (form && e.target.tagName==='TEXTAREA') state.drafts[form.dataset.feedback] = e.target.value;
  });

  document.addEventListener('submit',e => {
    const id = e.target.dataset.feedback;
    if (!id) return;
    e.preventDefault();
    const s = state, body = (s.drafts[id] || '').trim(), task = id==='task';
    if (!canWrite() || !body || (task && !s.kind)) return toast(task && !s.kind ? L('Wybierz typ zgłoszenia','Выбери тип обращения','Choose the type') : L('Napisz treść','Напиши текст','Write the text'));
    const query = task ? sb.from('feedback_tasks').insert({kind:s.kind,body}) : sb.from('feedback_comments').insert({task_id:id,body});
    save(s,query,() => {
      delete s.drafts[id];
      if (task) Object.assign(s,{add:false,kind:'',filter:'',sort:'desc',open:null});
    });
  });
  document.addEventListener('click',async e => {
    const s = state, b = e.target.closest('button');
    if (!s || !b || st.scr!=='feedback') return;
    const d = b.dataset;
    if ('fbAdd' in d) { s.add = !s.add; paint(s); if (s.add) { document.querySelector('.fb-create')?.scrollIntoView({block:'nearest'}); document.getElementById('fb-text-task')?.focus({preventScroll:true}); } }
    if (d.fbKind) { s.kind = d.fbKind; paint(s); }
    if (d.fbFilter != null) { s.filter = d.fbFilter; paint(s); }
    if (d.fbSort) { s.sort = d.fbSort; paint(s); }
    if (d.fbStatus && isAdmin() && s.open) { const t = s.tasks.find(x => x.id===s.open); if (t && t.status!==d.fbStatus) save(s,sb.from('feedback_tasks').update({status:d.fbStatus}).eq('id',s.open),()=>{}); }
    if ('fbRefresh' in d) load(s);
    if (d.thread) { s.open = s.open===d.thread?null:d.thread; paint(s); }
    const id = d.fbDelete;
    if (id && canWrite() && s.tasks.some(t=>t.id===id && t.created_by===me) &&
        await askConfirm(L('Usunąć zgłoszenie?','Удалить обращение?','Delete feedback?'),L('Usuniemy też komentarze.','Комментарии тоже будут удалены.','Comments will also be deleted.'),remove(),true)) {
      save(s,sb.from('feedback_tasks').delete().eq('id',id),()=>{ delete s.drafts[id]; s.open=null; });
    }
  });
})();
