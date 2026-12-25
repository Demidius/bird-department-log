// Use the existing desktop columns. Move live controls once per render so
// uploads, delegated handlers and form state stay with the original nodes.
const paneMedia = matchMedia('(min-width:1000px) and (min-height:500px) and (orientation:landscape)');
const pcPanes = () => isPC() && paneMedia.matches;
(() => {
  const screens = ['feedback','drugs','dcard','reports','exp','studies','rscard'];
  const selected = el => el?.classList.add('pcsel');
  function layout() {
    const procedure = st.add?.step === 'form' && ['plan','stool','stool_delay'].includes(st.add.kind);
    if ((!procedure && !st.uform && !screens.includes(st.scr)) || !pcPanes()) return;
    const list = document.querySelector('.pc-list'), right = document.querySelector('.pc-det');
    if (!list || !right) return;
    function pane(key, title, close='') {
      right.dataset.pane = key;
      right.innerHTML = `<div class="topbar"><span>${title}</span>${close}</div><div class="pane-body"></div>`;
      return right.lastElementChild;
    }
    function dock(sheet, key) {
      if (!sheet) return;
      if (sheet.previousElementSibling?.matches('.scrim,.repscrim')) sheet.previousElementSibling.remove();
      right.dataset.pane = key;
      right.replaceChildren(sheet);
      sheet.classList.add('pane-sheet');
    }
    if (st.uform) {
      dock(document.querySelector('.scrim[data-close="uform"] + .bl-sheet'), 'user-' + st.uform.id);
      return;
    }
    if (procedure) {
      dock(document.querySelector('.scrim[data-close="add"] + .bl-sheet'),st.add.kind);
      return;
    }
    if (st.scr==='studies' || st.scr==='rscard') {
      if (st.rsf) dock(document.querySelector('.scrim[data-rs] + .rssheet'),'rsf-' + (st.rsf.id || 'new'));
      else if (st.rsp) dock(document.querySelector('.scrim[data-rsp] + .rssheet'),'rsp-' + (st.rsp.id || 'new'));
      else if (st.rse) dock(document.querySelector('.scrim[data-rs] + .rssheet'),'rse');
      return;
    }
    if (st.scr==='feedback') {
      const create=list.querySelector('.fb-create'), row=list.querySelector('.fb-card.open');
      if (create) {
        row?.querySelector('.fb-panel')?.remove();
        pane('new', L('Nowe zgłoszenie','Новое обращение','New feedback')).append(create);
      } else if (row) {
        const button=row.querySelector('[data-thread]'), id=button.dataset.thread;
        const body=pane(id,L('Szczegóły zgłoszenia','Подробности обращения','Feedback details'),
          `<button class="bl-x" data-pane-close aria-label="${L('Zamknij','Закрыть','Close')}">${ic('x',18)}</button>`);
        const summary=document.createElement('div');
        summary.className='fb-row';
        summary.append(row.querySelector('.bl-badge').cloneNode(true),row.querySelector('.fb-main').cloneNode(true));
        const card=document.createElement('article');
        card.className=row.className;
        card.append(summary,row.querySelector('.fb-panel'));
        body.append(card);
        selected(row);
        right.querySelector('[data-pane-close]').onclick=()=>button.click();
      } else {
        const hint=right.querySelector('.pc-empty p');
        if (hint) hint.textContent=L('Wybierz zgłoszenie','Выбери обращение','Select feedback');
      }
    } else if (st.scr==='reports') {
      const f=st.rform;
      if (!f) return;
      selected([...list.querySelectorAll('[data-rpedit],[data-rpnew]')].find(b=>f.id?b.dataset.rpedit===f.id:b.dataset.rpnew));
      const sheet=document.querySelector('.rpsh');
      if (!sheet) return;
      const fields=document.createElement('div');
      fields.className='pane-fields';
      const footer=sheet.querySelector('.rpfoot');
      fields.append(...sheet.querySelectorAll(':scope > :not(.grip,.head,.rpfoot)'));
      footer.before(fields);
      dock(sheet,f.id || 'new');
    } else if (st.scr==='exp') {
      const pdf=document.querySelector('#repl .repv,#repl .repm');
      if (pdf) {
        dock(pdf,'pdf');
        list.querySelector('.exbox')?.querySelectorAll('.excnt,.exwrap,.exbtns').forEach(el=>el.remove());
        if (st.repf) selected(list.querySelector('[data-repf]'));
      } else {
        const body=pane('table-'+EXP.set,L('Podgląd tabeli','Предпросмотр таблицы','Table preview'));
        body.append(...list.querySelectorAll('.exbox>.excnt,.exbox>.exwrap,.exbox>.exbtns'));
      }
    } else {
      const f=st.dform;
      if (!f && st.scr!=='dcard') return;
      const item=[...list.querySelectorAll('[data-dnew],[data-drug]')].find(b=>f && !f.id ?
        b.dataset.dnew && b.dataset.dname===f.sourceName : b.dataset.drug===(f?.id || st.drug) && b.dataset.drug);
      selected(item);
      if (f) dock(document.querySelector('.scrim[data-dclose] + .bl-sheet'),f.id || f.sourceName || 'new');
    }
  }
  function scrollArea(root) {
    return root?.querySelector('.pane-fields,.shbody,.repscroll,.exwrap') || root?.querySelector('.pane-body,.pane-sheet');
  }
  addEventListener('DOMContentLoaded',()=>{
    const previous=render;
    render=function(){
      const old=document.querySelector('.pc-det[data-pane]');
      const scroller=scrollArea(old);
      const top=scroller?.scrollTop, left=scroller?.scrollLeft;
      previous();
      layout();
      const next=document.querySelector('.pc-det[data-pane]');
      if (next && old && old.dataset.pane===next.dataset.pane && scroller) {
        const scroll=scrollArea(next);
        if (scroll) { scroll.scrollTop=top; scroll.scrollLeft=left; }
      }
    };
    paneMedia.addEventListener('change',()=>{ if (screens.includes(st.scr) || st.uform || st.add?.step === 'form') render(); });
  });
  // The email sheet is rebuilt on resize as well as on button clicks.
  document.addEventListener('input',e=>{
    if (st.rform && pcPanes() && e.target.matches('#rpemail,#rpmd,#rphour')) rpRead();
  });
  // Returning to table filters dismisses the optional PDF view.
  window.addEventListener('change',e=>{
    if (st.scr==='exp' && pcPanes() && e.target.closest('.pc-list [data-exd]')) st.rep=st.repf=null;
  },true);
  window.addEventListener('click',e=>{
    if (st.scr==='exp' && pcPanes() && e.target.closest('.pc-list [data-exset],.pc-list [data-exper],.pc-list [data-repf],.pc-list [data-repcollection],.pc-list [data-exsp]')) st.rep=st.repf=null;
  },true);
})();
