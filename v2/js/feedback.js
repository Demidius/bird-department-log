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
  const more = moreScreen;
  moreScreen = function () {
    const html = more(), i = html.indexOf('data-scr="qrlist"');
    if (i < 0) return html;
    const end = html.indexOf('</button>',i)+9;
    return html.slice(0,end) + `<button class="mrow" data-scr="feedback"><span class="mic2">${ic('chat',20)}</span><span class="mt"><b>${title()}</b><small>${L('propozycje, błędy, pytania','предложения, ошибки, вопросы','suggestions, bugs, questions')}</small></span><span class="chev">${ic('chev',16)}</span></button>` + html.slice(end);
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
  const meta = r => `<small>${esc(r.created_by ? nameOf(r.created_by) : '…')} · ${esc(new Date(r.created_at).toLocaleString(LOC(),{dateStyle:'short',timeStyle:'short'}))}</small>`;
  function select(key,label,options,value,disabled=false) {
    return `<select id="fb-${key}" aria-label="${label}" ${disabled?'disabled':''}>${Object.entries(options).map(([v,t]) => `<option value="${v}" ${value===v?'selected':''}>${t}</option>`).join('')}</select>`;
  }
  function editor(s,id) {
    const task = id === 'task', label = task ? L('Opis','Описание','Description') : L('Dodaj komentarz','Добавить комментарий','Add a comment');
    const type = L('Typ zgłoszenia','Тип обращения','Feedback type');
    return `<form data-feedback="${id}">${task?select('kind',type,{'':type,...kinds()},s.kind):''}
      <textarea required id="fb-text-${id}" rows="${task?4:2}" maxlength="${task?4000:2000}" aria-label="${label}" placeholder="${label}" ${s.busy?'disabled':''}>${esc(s.drafts[id])}</textarea>
      <button class="bl-btn solid" ${s.busy?'disabled':''}>${send()}</button></form>`;
  }
  function card(s,t) {
    const id = esc(t.id), open = s.open === id, replies = s.threads.get(id);
    return `<article class="mgrp">
      <button class="fb-row" data-thread="${id}" aria-expanded="${open}">
        <span class="fb-line"><b>${kinds()[t.kind]}</b><span class="fb-tag fb-${esc(t.status)}">${statuses()[t.status]}</span></span>
        <span class="fb-body">${esc(t.body)}</span>
        <span class="fb-line">${meta(t)} ${ic('chat',16)} ${replies.length} ${ic('chev',15)}</span>
      </button>
      ${open ? `<div class="fb-panel">
        <div class="fb-line">${isAdmin()?select('status',statusLabel(),statuses(),t.status,s.busy):''}
        ${canWrite() && t.created_by===me?`<button class="bl-btn" data-fb-delete="${id}" ${s.busy?'disabled':''}>${remove()}</button>`:''}</div>
        ${replies.map(c => `<div class="fb-comment">${meta(c)}<div class="fb-body">${esc(c.body)}</div></div>`).join('')}
        ${canWrite()?editor(s,id):''}</div>` : ''}
    </article>`;
  }
  function screen() {
    if (!state || state.user !== me) state = {user:me,version:0,tasks:[],drafts:{},filter:'',sort:'desc',kind:''};
    const s = state;
    if (!entered) { entered = true; load(s); }
    const order = Object.keys(statuses());
    const rows = s.tasks.filter(t => !s.filter || t.status===s.filter).sort((a,b) => {
      if (s.sort==='status') return order.indexOf(a.status)-order.indexOf(b.status) || byDate(b,a);
      return s.sort==='asc'?byDate(a,b):byDate(b,a);
    });
    const all = L('Wszystkie statusy','Все статусы','All statuses');
    const sorts = {desc:L('Najnowsze','Сначала новые','Newest first'),asc:L('Najstarsze','Сначала старые','Oldest first'),status:L('Według statusu','По статусу','By status')};
    const add = canWrite()?`<button class="bl-btn solid" data-fb-add aria-expanded="${!!s.add}">${s.add?L('Zamknij','Закрыть','Close'):L('+ Dodaj','+ Добавить','+ Add')}</button>`:'';
    return topbar(title(),add)+`<div class="scroll"><div class="fb">
      ${s.add && canWrite()?`<div class="mgrp fb-create">${editor(s,'task')}</div>`:''}
      <div class="fb-line">${select('filter',statusLabel(),{'':all,...statuses()},s.filter)}
      ${select('sort',L('Sortowanie','Сортировка','Sort'),sorts,s.sort)}
      <button data-fb-refresh aria-label="${refresh()}" ${s.loading?'disabled':''}>↻</button></div>
      ${s.failed?`<p role="alert">${L('Nie udało się odświeżyć','Не удалось обновить','Refresh failed')}</p>`:''}
      ${rows.map(t => card(s,t)).join('') || (s.failed?'':`<p class="empty">${s.loading?'…':L('Brak zgłoszeń','Нет обращений','No feedback')}</p>`)}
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
  document.addEventListener('change',e => {
    const s = state, el = e.target;
    if (!el.closest('.fb') || !s) return;
    if (el.id==='fb-kind') s.kind = el.value;
    if (el.id==='fb-filter' || el.id==='fb-sort') { s[el.id.slice(3)] = el.value; paint(s); }
    if (el.id==='fb-status' && isAdmin()) save(s,sb.from('feedback_tasks').update({status:el.value}).eq('id',s.open),()=>{});
  });
  document.addEventListener('submit',e => {
    const id = e.target.dataset.feedback;
    if (!id) return;
    e.preventDefault();
    const s = state, body = (s.drafts[id] || '').trim(), task = id==='task';
    if (!canWrite() || !body || (task && !s.kind)) return toast(L('Uzupełnij pola','Заполни поля','Complete the fields'));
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
    if ('fbAdd' in d) { s.add = !s.add; paint(s); document.querySelector('.fb-create')?.scrollIntoView({block:'nearest'}); }
    if ('fbRefresh' in d) load(s);
    if (d.thread) { s.open = s.open===d.thread?null:d.thread; paint(s); }
    const id = d.fbDelete;
    if (id && canWrite() && s.tasks.some(t=>t.id===id && t.created_by===me) &&
        await askConfirm(L('Usunąć zgłoszenie?','Удалить обращение?','Delete feedback?'),L('Usuniemy też komentarze.','Комментарии тоже будут удалены.','Comments will also be deleted.'),remove(),true)) {
      save(s,sb.from('feedback_tasks').delete().eq('id',id),()=>{ delete s.drafts[id]; s.open=null; });
    }
  });
})();
