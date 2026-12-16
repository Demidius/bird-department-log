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
      const seen = +(store.get('v2fb-seen-' + (me || '')) || 0), [t, c] = await Promise.all(['feedback_tasks','feedback_comments'].map(x => rows(x)));
      const active = new Set(t.filter(x => !x.archived).map(x => x.id));
      const n = [...t, ...c].filter(x => active.has(x.task_id || x.id)).filter(r => r.created_by !== me && Date.parse(r.created_at) > seen).length;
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
      const [tasks, replies, watches] = await Promise.all([rows('feedback_tasks'), rows('feedback_comments'),fetchAll('feedback_watches','id')]);
      if (s.version !== version) return;
      const threads = new Map(tasks.map(t => [t.id,[]]));
      replies.sort(byDate).forEach(c => threads.get(c.task_id)?.push(c));
      s.watches=new Map(watches.map(w=>[w.task_id||'all',w.id]));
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
  // Keep the list and the "More" counter free of image payloads.
  async function rows(table) {
    const cols = 'id,created_by,created_at,body,picture_count,'+(table==='feedback_tasks'?'kind,status,archived':'task_id,edited_at');
    const result = [];
    for (;;) {
      const part = must(await sb.from(table).select(cols).order('id',{ascending:true}).range(result.length,result.length+999));
      result.push(...part);
      if (part.length<1000) return result;
    }
  }
  function bell(s,id) {
    const on = s.watches.has(id), t = id==='all' ? L('Powiadamiaj o wszystkich zgłoszeniach i komentarzach','Уведомлять обо всех обращениях и комментариях','Notify about all feedback and comments') : L('Powiadamiaj o odpowiedziach','Уведомлять об ответах','Notify about replies');
    return `<button type="button" class="fb-bell" data-watch="${esc(id)}" role="switch" aria-checked="${on}" aria-label="${t}" title="${t}" ${s.busy||s.loading?'disabled':''}>${ic('bell',18)}<i class="ntsw"></i></button>`;
  }
  async function toggle(s,id) {
    if (s.busy || s.loading || (id==='all'&&!isAdmin())) return;
    const old = s.watches.get(id);
    s.busy = true;
    try {
      if (!old && !ntfHere() && !await ntfEnable()) return;
      if (state!==s || s.user!==me) return;
      const table = sb.from('feedback_watches');
      must(await (old ? table.delete().eq('id',old) : table.insert({task_id:id==='all'?null:id})).select('id').single());
      await load(s);
    } catch { toast(L('Nie udało się zmienić subskrypcji','Не удалось изменить подписку','Could not update subscription')); }
    finally { s.busy=false; paint(s); }
  }
  const imageLabel = () => L('Zdjęcie lub zrzut ekranu','Фото или скриншот','Photo or screenshot');
  const src = data => 'data:image/jpeg;base64,'+esc(data);
  function picker(s,id) {
    const files = s.files[id] || [], mic = typeof micBtn==='function' && SR;
    // thumbnails with a × in the corner, then one row of two equal buttons under the text: dictate · add photo
    const thumbs = files.length ? `<div class="fb-images fb-pick">${files.map((x,i)=>`<span class="fb-th"><img src="${src(x)}" alt=""><button type="button" class="fb-unpick" data-unpick="${i}" aria-label="${remove()}" ${s.busy?'disabled':''}>${ic('x',12,3)}</button></span>`).join('')}</div>` : '';
    const add = files.length<3 ? `<label class="fb-addpic fb-tool">${ic('cam',20)}<span>${id!=='task'?(files.length?L('Jeszcze','Ещё','More'):L('Zdjęcie','Фото','Photo')):files.length?L('Jeszcze zdjęcie','Ещё фото','Another photo'):L('Dodaj zdjęcie','Добавить фото','Add photo')}</span><input type="file" accept="image/*" multiple data-fb-files="${id}" ${s.busy?'disabled':''}></label>` : '';
    const voice = mic ? `<button class="mic fb-tool" type="button" data-mic="fb-text-${id}" ${s.busy?'disabled':''}>${ic('mic',20)}<span>${L('Dyktuj','Надиктовать','Dictate')}</span></button>` : '';
    // a reply: dictate · photo · send in one row (the send button comes from editor())
    if (id!=='task') return thumbs + `<div class="fb-tools fb-bar">${voice}${add}<button class="bl-btn solid fb-tool" ${s.busy?'disabled':''}>${send()}</button></div>`;
    return thumbs + (add||voice ? `<div class="fb-tools">${voice}${add}</div>` : '');
  }
  async function encode(file) {
    const img = new Image(), url = URL.createObjectURL(file);
    try {
      img.src=url; await img.decode();
      const c=document.createElement('canvas'), ctx=c.getContext('2d');
      for (const size of [2560,1920,1440,1080,800]) {
        const k=Math.min(1,size/Math.max(img.width,img.height));
        c.width=Math.max(1,Math.round(img.width*k)); c.height=Math.max(1,Math.round(img.height*k));
        ctx.fillStyle='white'; ctx.fillRect(0,0,c.width,c.height); ctx.drawImage(img,0,0,c.width,c.height);
        const jpeg=c.toDataURL('image/jpeg',.9).split(',')[1];
        if (jpeg && jpeg.length<=960000) return jpeg;
      }
      throw Error('size');
    } finally { URL.revokeObjectURL(url); }
  }
  async function attach(s,id,files) {
    if (!files.length || s.busy) return;
    const list=s.files[id] ||= [];
    if (files.length+list.length>3) return toast(L('Maksymalnie 3 zdjęcia','Максимум 3 фотографии','Up to 3 images'));
    s.busy=true; paint(s);
    try { for (const file of files) list.push(await encode(file)); }
    catch { toast(L('Nie udało się wczytać zdjęcia','Не удалось открыть фото','Could not open image')); }
    finally { s.busy=false; paint(s); }
  }
  document.addEventListener('change',e=>{
    if (e.target.dataset.fbFiles) attach(state,e.target.dataset.fbFiles,[...e.target.files]);
  });
  document.addEventListener('paste',e=>{
    const f=e.target.closest('form[data-feedback]');
    if (f && e.clipboardData?.files.length) { e.preventDefault(); attach(state,f.dataset.feedback,[...e.clipboardData.files]); }
  });
  function gallery(s,r,table) {
    if (!r.picture_count) return '';
    const key=table+':'+r.id;
    if (!s.images.has(key)) {
      s.images.set(key,null);
      (async()=>{
        try {
          const row=must(await sb.from(table).select('pictures').eq('id',r.id).single());
          s.images.set(key,row.pictures);
        } catch { s.images.set(key,false); }
        if (s.open===(r.task_id||r.id)) paint(s);
      })();
    }
    const items=s.images.get(key);
    if (!items) return items===null?'…':`<button class="bl-btn" data-retry-pics="${esc(key)}">${refresh()}</button>`;
    return `<div class="fb-images fb-gal">${items.map(x=>`<button type="button" class="fb-th" data-zoom-fb><img alt="${imageLabel()}" src="${src(x)}"></button>`).join('')}</div>`;
  }
  function zoom(img) {
    const dialog=document.createElement('dialog');
    dialog.className='fb-view';
    dialog.innerHTML=`<button class="bl-x" aria-label="${L('Zamknij','Закрыть','Close')}">${ic('x',20)}</button><div></div>`;
    const pic=img.cloneNode();
    dialog.querySelector('div').append(pic);
    dialog.onclick=e=>{ if(e.target===pic) pic.classList.toggle('large'); else dialog.close(); };
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog); dialog.showModal();
  }
  window.openFeedback = id => {
    st.nsheet=null;
    go({scr:'feedback'});
    const s=state;
    s.archive=false; s.filter=''; s.open=id||null; s.add=false; s.images.clear();
    load(s).then(()=>{
      if (s!==state || st.scr!=='feedback' || s.open!==(id||null)) return;
      if (id && isAdmin() && s.tasks.some(t=>t.id===id && t.archived)) { s.archive=true; paint(s); }
      const card=document.querySelector('.fb-card.open');
      if (card) card.scrollIntoView({block:'start'});
      else if (id && !s.failed) toast(L('Zgłoszenie jest niedostępne','Обращение недоступно','Feedback unavailable'));
    });
  };
  function editor(s,id) {
    const task = id === 'task', label = task ? L('Opisz propozycję, błąd lub pytanie…','Опиши предложение, ошибку или вопрос…','Describe the suggestion, bug or question…') : L('Dodaj komentarz…','Добавить комментарий…','Add a comment…');
    const kindsRow = task ? `<div class="bl-field"><span>${L('Typ','Тип','Type')}</span><div class="bl-chips">${Object.entries(kinds()).map(([k,t]) => `<button type="button" class="bl-chip g-${KG[k]}" data-fb-kind="${k}" aria-pressed="${s.kind===k}">${KIC[k]}${t}</button>`).join('')}</div></div>` : '';
    return `<form data-feedback="${id}" class="${task?'fb-form':'fb-reply'}">${kindsRow}
      <div class="bl-text"><textarea ${s.files[id]?.length?'':'required'} id="fb-text-${id}" rows="${task?4:2}" data-grow maxlength="${task?4000:2000}" aria-label="${label}" placeholder="${label}" ${s.busy?'disabled':''}>${esc(s.drafts[id]||'')}</textarea></div>
      ${picker(s,id)}${task?`<div class="fb-acts">${task?`<button type="button" class="bl-btn" data-fb-add>${L('Anuluj','Отмена','Cancel')}</button>`:''}<button class="bl-btn solid" ${s.busy?'disabled':''}>${send()}</button></div>`:''}</form>`;
  }
  const archiveLabel = () => L('Archiwum','Архив','Archive');
  const boxIcon = SVG('<path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/>');
  function actions(id,archived) {
    const move = archived ? L('Przywróć','Восстановить','Restore') : L('Przenieś do archiwum','В архив','Move to archive');
    return `<details class="fb-actions">
      <summary aria-label="${L('Opcje zgłoszenia','Действия с обращением','Feedback actions')}">•••</summary>
      <div>
        <button data-fb-move="${id}">${archived?ic('back',18):boxIcon}${move}</button>
        <button data-fb-delete="${id}">${SVG('<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>')}${L('Usuń zgłoszenie','Удалить обращение','Delete feedback')}</button>
      </div>
    </details>`;
  }
  function card(s,t) {
    const id = esc(t.id), open = s.open === t.id, replies = s.threads.get(t.id) || [], fresh = isNew(s,t), freshC = replies.filter(c => isNew(s,c)).length;
    return `<article class="fb-card g-${KG[t.kind]}${open?' open':''}">
      ${isAdmin()?actions(id,t.archived):''}
      <button class="fb-row" data-thread="${id}" aria-expanded="${open}">
        <span class="bl-badge sm">${KIC[t.kind]}</span>
        <span class="fb-main"><span class="fb-line"><b>${kinds()[t.kind]}</b><span class="fb-tag g-${SG[t.status]}">${statuses()[t.status]}</span>${fresh?`<em class="nw">${L('nowe','новое','new')}</em>`:''}</span>
        <span class="fb-body">${esc(t.body)}</span>
        <span class="fb-meta">${esc(t.created_by ? nameOf(t.created_by) : '…')} · ${esc(when(t))}${t.picture_count?' · 📎 '+t.picture_count:''}<span class="fb-cnt${freshC?' hasnew':''}">${ic('chat',14)}${replies.length}${freshC?` <i>+${freshC}</i>`:''}</span></span></span>
        <span class="fb-chev">${ic('chev',16)}</span>
      </button>
      ${open ? `<div class="fb-panel">
        ${gallery(s,t,'feedback_tasks')}
        ${t.archived?'':`<div class="fb-ctl">${isAdmin()?`<label class="fb-stsel g-${SG[t.status]}"><span class="sr">${statusLabel()}</span><i class="dot"></i><select class="inp" data-fb-status="${esc(t.status)}" aria-label="${statusLabel()}" ${s.busy?'disabled':''}>${Object.entries(statuses()).map(([k,v]) => `<option value="${k}" ${t.status===k?'selected':''}>${v}</option>`).join('')}</select>${ic('chev',14)}</label>`:''}${bell(s,id)}</div>`}
        ${replies.length?`<div class="fb-thread">${replies.map(c => comment(s,c)).join('')}</div>`:''}
        ${!t.archived && canWrite()?editor(s,t.id):''}
        ${!isAdmin() && canWrite() && t.created_by===me?`<button type="button" class="bl-btn danger fb-del" data-fb-delete="${id}" ${s.busy?'disabled':''}>${ic('x',16)}${L('Usuń zgłoszenie','Удалить обращение','Delete feedback')}</button>`:''}
      </div>` : ''}
    </article>`;
  }
  // a comment: its author can edit the text or delete it, an administrator can delete any comment
  function comment(s,c) {
    const mine = !s.archive && canWrite() && c.created_by===me, del = !s.archive && (mine || isAdmin()), photoOnly = c.body==='📷' && c.picture_count;
    const head = `<p class="ch"><b>${esc(c.created_by ? nameOf(c.created_by) : '…')}</b> <span>${esc(when(c))}${c.edited_at?' · '+L('edytowano','изменено','edited'):''}</span>${isNew(s,c)?` <em class="nw">${L('nowy','новый','new')}</em>`:''}</p>`;
    const av = `<span class="bl-av sm2">${esc(ini(nameOf(c.created_by)))}</span>`;
    if (s.editC===c.id && mine) return `<div class="cmt editing">${av}<div>${head}<form class="fb-cedit" data-fb-edit="${c.id}"><div class="bl-text"><textarea id="fb-edit-${c.id}" data-grow rows="2" maxlength="2000" aria-label="${L('Treść komentarza','Текст комментария','Comment text')}" ${s.busy?'disabled':''}>${esc(s.editText ?? (photoOnly?'':c.body))}</textarea></div>
      <div class="fb-cbtns"><button type="button" class="bl-btn" data-fb-cedit-cancel>${L('Anuluj','Отмена','Cancel')}</button><button class="bl-btn solid" ${s.busy?'disabled':''}>${L('Zapisz','Сохранить','Save')}</button></div></form>${gallery(s,c,'feedback_comments')}</div></div>`;
    return `<div class="cmt">${av}<div>${head}${photoOnly?'':`<p class="ct">${esc(c.body)}</p>`}${gallery(s,c,'feedback_comments')}
      ${del?`<div class="fb-cacts">${mine?`<button type="button" data-fb-cedit="${c.id}" ${s.busy?'disabled':''}>${ic('pen',14)}${L('Edytuj','Изменить','Edit')}</button>`:''}<button type="button" class="dg" data-fb-cdel="${c.id}" ${s.busy?'disabled':''}>${ic('x',14)}${L('Usuń','Удалить','Delete')}</button></div>`:''}</div></div>`;
  }
  function screen() {
    if (!state || state.user !== me) state = {user:me,version:0,tasks:[],threads:new Map(),drafts:{},files:{},images:new Map(),watches:new Map(),filter:'',sort:'desc',kind:'',seen:+(store.get(seenKey())||0)};
    const s = state;
    if (!entered) { entered = true; s.seen = +(store.get(seenKey())||0); load(s).then(() => { store.set(seenKey(), String(Date.now())); UNSEEN.n = 0; }); }
    const order = Object.keys(statuses());
    const archive = isAdmin() && !!s.archive;
    const visible = s.tasks.filter(t => !!t.archived === archive);
    const rows = visible.filter(t => !s.filter || t.status===s.filter).sort((a,b) => {
      if (s.sort==='status') return order.indexOf(a.status)-order.indexOf(b.status) || byDate(b,a);
      return s.sort==='asc'?byDate(a,b):byDate(b,a);
    });
    const cnt = k => visible.filter(t => !k || t.status===k).length;
    const sorts = {desc:L('Najnowsze','Новые','Newest'),asc:L('Najstarsze','Старые','Oldest'),status:L('Status','Статус','Status')};
    const chips = [['', L('Wszystkie','Все','All')], ...Object.entries(statuses())].map(([k,v]) => `<button type="button" class="bl-chip${k?' g-'+SG[k]:''}" data-fb-filter="${k}" aria-pressed="${s.filter===k}">${v} <span class="cn">${cnt(k)}</span></button>`).join('');
    const switchView = isAdmin() ? `<button class="bl-x" data-fb-archive aria-label="${archive?title():archiveLabel()}" aria-pressed="${archive}">${archive?ic('chat',18):boxIcon}</button>` : '';
    return topbar(archive?archiveLabel():title(),switchView+`<button class="bl-x" data-fb-refresh aria-label="${refresh()}" ${s.loading?'disabled':''}>${ic('sync',18,2.2)}</button>`)+`<div class="scroll"><div class="fb">
      ${!archive && canWrite() && s.add ? `<div class="fb-create">${editor(s,'task')}</div>` : ''}
      ${!archive && canWrite() && (!s.add || pcPanes()) ?
        `<div class="fb-toolbar"><button class="bl-btn wide fb-newbtn" data-fb-add ${s.add?'disabled':''}>${ic('plus',18)}${L('Nowe zgłoszenie','Новое обращение','New feedback')}</button>${isAdmin()?bell(s,'all'):''}</div>` : ''}
      ${s.watches.size&&!ntfHere()?ntfWarn():''}
      <p class="tip fb-tip">${archive?L('Archiwum zgłoszeń','Архив обращений','Archived feedback'):L('Propozycje, błędy i pytania dotyczące aplikacji — widzą je wszyscy, odpowiada administrator.','Предложения, ошибки и вопросы по приложению — их видят все, отвечает администратор.','Suggestions, bugs and questions about the app — everyone sees them, the administrator answers.')}</p>
      <div class="chiprow fb-chips"><div class="bl-chips nowrap">${chips}</div></div>
      <div class="bl-seg three fb-sort">${Object.entries(sorts).map(([k,v]) => `<button type="button" data-fb-sort="${k}" aria-pressed="${s.sort===k}">${v}</button>`).join('')}</div>
      ${s.failed?`<p class="err" role="alert">${L('Nie udało się odświeżyć','Не удалось обновить','Refresh failed')}</p>`:''}
      <div class="fb-list">${rows.map(t => card(s,t)).join('') || (s.failed?'':`<div class="emptyx">${ic('chat',28)}<b>${s.loading?'…':s.filter?L('Brak zgłoszeń z tym statusem','Нет обращений с этим статусом','No feedback with this status'):L('Brak zgłoszeń','Пока нет обращений','No feedback yet')}</b>${!archive&&!s.loading&&!s.filter&&canWrite()?`<p>${L('Masz pomysł albo coś nie działa? Napisz — to pomoże ulepszyć aplikację.','Есть идея или что-то не работает? Напиши — это поможет улучшить приложение.','Have an idea or something is broken? Write — it helps improve the app.')}</p>`:''}</div>`)}</div>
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
      document.querySelectorAll('textarea[data-grow]').forEach(grow);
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
  // the text field grows with the text (up to ~60% of the screen, then it scrolls)
  function grow(t) { t.style.height='auto'; t.style.height=Math.min(t.scrollHeight+3, Math.round(innerHeight*.6))+'px'; }
  document.addEventListener('input',e => {
    if (e.target.matches?.('textarea[data-grow]')) grow(e.target);
    if (e.target.closest?.('form[data-fb-edit]') && state) state.editText = e.target.value;
    const form = e.target.closest('form[data-feedback]');
    if (form && e.target.tagName==='TEXTAREA') state.drafts[form.dataset.feedback] = e.target.value;
  });

  document.addEventListener('change',e => {
    const sel = e.target.closest?.('select[data-fb-status]'), s = state;
    if (!sel || !s || !isAdmin() || !s.open) return;
    const t = s.tasks.find(x => x.id===s.open);
    if (t && t.status!==sel.value) save(s,sb.from('feedback_tasks').update({status:sel.value}).eq('id',s.open),()=>{});
  });
  document.addEventListener('submit',e => {
    const cid = e.target.dataset?.fbEdit;
    if (cid) {
      e.preventDefault();
      const s = state, c = s && [...s.threads.values()].flat().find(x => x.id===cid);
      if (!c || !canWrite() || c.created_by!==me) return;
      const body = (s.editText ?? (e.target.querySelector('textarea')?.value || '')).trim() || (c.picture_count ? '📷' : '');
      if (!body) return toast(L('Napisz treść albo usuń komentarz','Напиши текст или удали комментарий','Write the text or delete the comment'));
      if (body===c.body) { s.editC=null; s.editText=null; paint(s); return; }
      return save(s,sb.from('feedback_comments').update({body}).eq('id',cid),() => { s.editC=null; s.editText=null; });
    }
    const id = e.target.dataset.feedback;
    if (!id) return;
    e.preventDefault();
    const s = state, body = (s.drafts[id] || '').trim() || (s.files[id]?.length ? '📷' : ''), task = id==='task';
    if (!canWrite() || !body || (task && !s.kind)) return toast(task && !s.kind ? L('Wybierz typ zgłoszenia','Выбери тип обращения','Choose the type') : L('Napisz treść','Напиши текст','Write the text'));
    const pictures=s.files[id] || [];
    const query = task ? sb.from('feedback_tasks').insert({kind:s.kind,body,pictures}) : sb.from('feedback_comments').insert({task_id:id,body,pictures});
    save(s,query,() => {
      delete s.files[id]; delete s.drafts[id];
      if (task) Object.assign(s,{add:false,kind:'',filter:'',sort:'desc',open:null});
    });
  });
  document.addEventListener('keydown',e => {
    const menu = e.key==='Escape' && document.querySelector('.fb-actions[open]');
    if (menu) { menu.open=false; menu.querySelector('summary').focus(); }
  });
  document.addEventListener('click',async e => {
    document.querySelectorAll('.fb-actions[open]').forEach(menu => {
      if (!menu.contains(e.target) || e.target.closest('button')) menu.open=false;
    });
    const summary = e.target.closest('.fb-actions summary');
    if (summary) requestAnimationFrame(() => {
      const menu = summary.parentElement;
      if (menu?.open && menu.lastElementChild.getBoundingClientRect().bottom > innerHeight-90) menu.scrollIntoView({block:'center'});
    });
    const s = state, b = e.target.closest('button');
    if (!s || !b || st.scr!=='feedback') return;
    const d = b.dataset;
    if ('fbArchive' in d && isAdmin() && !s.busy) {
      s.archive=!s.archive; s.filter=''; s.open=null; s.editC=null; s.images.clear();
      paint(s); return;
    }
    if (d.fbMove && isAdmin()) {
      const t=s.tasks.find(x=>x.id===d.fbMove);
      if (t) return save(s,sb.from('feedback_tasks').update({archived:!t.archived}).eq('id',t.id),()=>{
        if (s.open===t.id) { s.open=null; s.editC=null; s.images.clear(); }
      });
      return;
    }
    if (d.watch) return toggle(s,d.watch);
    if ('zoomFb' in d) return zoom(b.querySelector('img'));
    if (d.retryPics) { s.images.delete(d.retryPics); paint(s); return; }
    if (d.unpick!=null) { s.files[b.closest('form').dataset.feedback].splice(+d.unpick,1); paint(s); return; }
    if ('fbAdd' in d) { if (s.busy) return; s.add = !s.add; if (s.add && pcPanes()) s.open=null; if (!s.add) { delete s.files.task; delete s.drafts.task; s.kind=""; } paint(s); if (s.add) { document.querySelector('.fb-create')?.scrollIntoView({block:'nearest'}); document.getElementById('fb-text-task')?.focus({preventScroll:true}); } }
    if (d.fbCedit) { if (s.busy) return; s.editC = d.fbCedit; s.editText = null; paint(s); const t = document.getElementById('fb-edit-'+d.fbCedit); if (t) { t.focus(); t.setSelectionRange(t.value.length,t.value.length); } return; }
    if ('fbCeditCancel' in d) { s.editC = null; s.editText = null; paint(s); return; }
    if (d.fbCdel) {
      const c = [...s.threads.values()].flat().find(x => x.id===d.fbCdel);
      if (c && ((canWrite() && c.created_by===me) || isAdmin()) && await askConfirm(L('Usunąć komentarz?','Удалить комментарий?','Delete the comment?'),L('Razem ze zdjęciami. Nie da się tego cofnąć.','Вместе с фото. Отменить нельзя.','Together with its photos. This cannot be undone.'),remove(),true))
        save(s,sb.from('feedback_comments').delete().eq('id',c.id),() => { if (s.editC===c.id) { s.editC=null; s.editText=null; } });
      return;
    }
    if (d.fbKind) { s.kind = d.fbKind; paint(s); }
    if (d.fbFilter != null) { s.filter = d.fbFilter; paint(s); }
    if (d.fbSort) { s.sort = d.fbSort; paint(s); }
    if (d.fbStatus && b.tagName==='BUTTON' && isAdmin() && s.open) { const t = s.tasks.find(x => x.id===s.open); if (t && t.status!==d.fbStatus) save(s,sb.from('feedback_tasks').update({status:d.fbStatus}).eq('id',s.open),()=>{}); }
    if ('fbRefresh' in d) load(s);
    if (d.thread) { if (pcPanes()) s.add=false; s.images.clear(); s.open = s.open===d.thread?null:d.thread; paint(s); }
    const id = d.fbDelete;
    if (id && s.tasks.some(t=>t.id===id && (isAdmin() || (canWrite() && t.created_by===me))) &&
        await askConfirm(L('Usunąć zgłoszenie?','Удалить обращение?','Delete feedback?'),L('Usuniemy też komentarze i zdjęcia. Nie da się tego cofnąć.','Комментарии и фото тоже будут удалены. Отменить нельзя.','Comments and photos will also be deleted. This cannot be undone.'),remove(),true)) {
      save(s,sb.from('feedback_tasks').delete().eq('id',id),()=>{ delete s.drafts[id]; delete s.files[id]; s.images.clear(); s.open=null; });
    }
  });
})();
