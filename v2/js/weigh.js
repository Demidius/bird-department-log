// weigh.js — v2: «Ważenie» (weighing) is its own kind, apart from «Zabieg» (procedure) (loads after plans.js, before main.js).
// «Zabieg» no longer shows the weight field nor the «Ważenie» chip (both stay when editing an old record that has them — the stored indexes
// of OPT.proc do not change). Old procedure records with only «Ważenie» read as «Ważenie · 1,2 kg». Regular weighing (plans.js) writes 'weigh'.
KINDS.proc = ['health', 'clipboard', () => L('Zabieg', 'Процедура', 'Procedure')];
KINDS.weigh = ['health', 'scale', () => L('Ważenie', 'Взвешивание', 'Weighing')];
if (!WHAT.health.includes('weigh')) WHAT.health.splice(WHAT.health.indexOf('proc') + 1, 0, 'weigh');
const wFmt = f => f.w != null ? `${String(f.w).replace('.', lang === 'en' ? '.' : ',')} ${f.wu || 'kg'}` : '';
const procOnlyWeigh = r => r.k === 'proc' && Array.isArray(r.f.kind) && r.f.kind.length === 1 && r.f.kind[0] === 0 && r.f.w != null;
const _recTitleWg = recTitle;
recTitle = function (r) {
  if (r.k === 'weigh' || procOnlyWeigh(r)) return kName('weigh') + (r.f.w != null ? ' · ' + wFmt(r.f) : '');
  return _recTitleWg(r);
};
// the form
const _fieldHTMLWg = fieldHTML;
fieldHTML = function (x) {
  const f = F();
  if (f && f.kind === 'proc' && x[0] === 'weight' && f.fv.w == null) return ''; // the weight is «Ważenie» now
  const h = _fieldHTMLWg(x);
  if (f && f.kind === 'proc' && x[0] === 'chips' && x[1] === 'kind' && !(f.fv.kind || []).includes(0)) return h.replace(/<button class="bl-chip phrase" data-fv="kind" data-i="0"[^>]*>[\s\S]*?<\/button>/, '');
  return h;
};
// Each animal owns its measurement rows. Keep draft values keyed by card id.
const wgKey = () => 'v2weight-unit-' + me;
const wgDay = date => ({date, time:'', weight:''});
function wgInit(f) {
  if (f.wgItems) return;
  const r = f.edit, day = wgDay(ymd(r ? r.at : Date.now()));
  if (r) {
    day.weight = String(r.f.w ?? '');
    day.time = r.f.nt ? '' : localDT(r.at).slice(11,16);
  }
  f.wgItems = r ? {[f.ani]:[day]} : Object.create(null);
  f.wgUnit = r ? r.f.wu || 'kg' : store.get(wgKey()) === 'g' ? 'g' : 'kg';
}
function wgNext(days) {
  const dates = days.map(d => d.date).filter(Boolean).sort(), today = ymd(Date.now());
  if (!dates.length) return today;
  const shift = (date, n) => { const d = new Date(date+'T12:00'); d.setDate(d.getDate()+n); return ymd(d); };
  const next = shift(dates[dates.length-1],1);
  return next <= today ? next : shift(dates[0],-1);
}
function wgBlocks(f, list) {
  const unit=f.wgUnit, date=L('Data','Дата','Date'), time=L('Godzina','Время','Time'), mass=L('Masa','Вес','Weight');
  const units=['g','kg'].map(u=>`<button data-wg="unit" data-value="${u}" aria-pressed="${u===unit}">${u}</button>`).join('');
  const blocks=list.map(a=>{
    const name=[anLine(a),a.sex && sexSym(a.sex),a.ring && !anLine(a).includes(a.ring) && a.ring].filter(Boolean).join(' ');
    const rows=f.wgItems[a.id] ||= [wgDay(ymd(Date.now()))];
    const lines=rows.map((d,i)=>{
      const label=esc(name+' · '+d.date), key=`data-owner="${esc(a.id)}" data-index="${i}"`;
      return `<div class="wg-line">
        <button data-wg="date" ${key} aria-label="${date} · ${label}">${esc(d.date.split('-').reverse().join('.'))}</button>
        <button data-wg="time" ${key} aria-label="${time} · ${label}">${esc(d.time || L('+ Czas','+ Время','+ Time'))}</button>
        <input inputmode="decimal" autocomplete="off" placeholder="0,00" data-wcell="${i}" data-owner="${esc(a.id)}" value="${esc(d.weight)}" aria-label="${mass} · ${label} (${unit})">
        ${rows.length>1?`<button class="wg-remove" data-wg="remove" ${key} aria-label="${L('Usuń pomiar','Убрать замер','Remove measurement')} · ${label}">${ic('x',16)}</button>`:''}
      </div>`;
    }).join('');
    return `<section class="wg-block"><b>${esc(name)}</b>
      <div class="wg-line wg-label"><span>${date}</span><span>${time}</span><span>${mass} (${unit})</span></div>
      ${lines}${f.edit?'':`<button class="wg-more" data-wg="add" data-owner="${esc(a.id)}">${ic('plus',16)}${L('Dodaj pomiar','Добавить замер','Add measurement')}</button>`}
    </section>`;
  }).join('');
  // one frame (frames.js rule): the unit, every animal's measurements, the hint
  return `<section class="arrcard wgcard"><div class="bl-row"><b style="flex:1">${mass}</b><div class="seg2">${units}</div></div>${blocks}
    ${f.edit?'':`<small class="tip">${L('Puste pola masy zostaną pominięte.','Пустые поля веса пропускаются.','Blank weights are skipped.')}</small>`}</section>`;
}
function wgMonth(month,selected,today) {
  const d=new Date(month+'-01T12:00'), y=d.getFullYear(), m=d.getMonth();
  const first=(d.getDay()+6)%7, last=new Date(y,m+1,0).getDate();
  const weekdays=Array.from({length:7},(_,i)=>new Date(2024,0,1+i).toLocaleDateString(LOC(),{weekday:'short'}));
  const buttons=Array.from({length:last},(_,i)=>{
    const date=ymd(new Date(y,m,i+1));
    return `<button data-date="${date}" aria-label="${date}" aria-pressed="${date===selected}" ${date>today?'disabled':date===today?'aria-current="date"':''}>${i+1}</button>`;
  });
  const title=d.toLocaleDateString(LOC(),{month:'long',year:'numeric'});
  return `<div class="wg-month"><button data-shift="-1" aria-label="${L('Poprzedni miesiąc','Предыдущий месяц','Previous month')}">‹</button>
    <b id="wg-title" aria-live="polite">${esc(title)}</b>
    <button data-shift="1" aria-label="${L('Następny miesiąc','Следующий месяц','Next month')}" ${month>=today.slice(0,7)?'disabled':''}>›</button></div>
    <div class="wg-dates">${weekdays.map(x=>`<span>${esc(x)}</span>`).join('')}${'<i></i>'.repeat(first)}${buttons.join('')}</div>`;
}
function wgPicker(f,day,kind,trigger) {
  const dlg=document.createElement('dialog'), today=ymd(Date.now()), isDate=kind==='date';
  dlg.className='wg-picker'; dlg.setAttribute('aria-labelledby','wg-title');
  dlg.innerHTML=`<div class="wg-content"></div><div class="wg-actions">
    <button data-cancel>${L('Anuluj','Отмена','Cancel')}</button>
    ${isDate?`<button data-date="${today}">${L('Dzisiaj','Сегодня','Today')}</button>`:`<button data-reset>${L('Usuń','Убрать','Clear')}</button><button data-apply>${L('Ustaw','Готово','Set')}</button>`}
  </div>`;
  const content=dlg.firstElementChild;
  let month=day.date.slice(0,7);
  if (isDate) content.innerHTML=wgMonth(month,day.date,today);
  else content.innerHTML=`<label id="wg-title">${L('Godzina','Время','Time')} · ${esc(day.date.split('-').reverse().join('.'))}<input type="time" value="${esc(day.time)}"></label>`;
  dlg.addEventListener('click',e=>{
    e.stopPropagation();
    const b=e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.hasAttribute('data-cancel')) return dlg.close();
    if (b.dataset.shift) {
      const dt=new Date(month+'-01T12:00');
      dt.setMonth(dt.getMonth()+Number(b.dataset.shift));
      month=ymd(dt).slice(0,7);
      content.innerHTML=wgMonth(month,day.date,today);
      content.querySelector('[data-shift="'+b.dataset.shift+'"]').focus();
      return;
    }
    if (F()===f) {
      if (isDate) day.date=b.dataset.date;
      else day.time=b.hasAttribute('data-reset')?'':content.querySelector('input').value;
      f.err='';
    }
    dlg.close();
    if (F()===f) {
      render();
      const {owner,index}=trigger.dataset;
      const next=[...document.querySelectorAll('[data-wg="'+kind+'"]')].find(x=>x.dataset.owner===owner && x.dataset.index===index);
      next?.focus({preventScroll:true});
    }
  });
  dlg.addEventListener('close',()=>dlg.remove(),{once:true});
  document.body.append(dlg); dlg.showModal();
}
const _genericFormWg = genericForm;
genericForm = function () {
  const f = F(); if (!f || f.kind !== 'weigh') return _genericFormWg();
  wgInit(f);
  const target = targetChip(!!f.edit).replace('data-step="who"','data-wg="pick"');
  const media = whenPhoto().replace(/<span class="atwrap">[\s\S]*?<\/span>(?=<label|<\/div>$)/,'');
  return `<div class="formbody wg-form">${target}${wgBlocks(f,tgt())}
    <label class="bl-field"><span>${descLbl()}</span>${area('note', f.note)}</label>${perAnimal()}${media}</div>${saveBtn()}`;
};
document.addEventListener('input', e => {
  const f = F(), t = e.target, d = t.dataset;
  if (!f?.wgItems || f.kind !== 'weigh' || f.busy || !d) return;
  if (d.wcell != null) f.wgItems[d.owner][d.wcell].weight = t.value;
});
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-wg-new],[data-wg]'); if (!b || !canWrite()) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const {wgNew, wg, value, index} = b.dataset;
  if (wgNew) {
    const a=anById(wgNew); if (!a || a.status === 'out') return;
    st.multi=new Set();
    newAdd({kind:'weigh',step:'form',target:'animal',ani:a.id,from:'direct'});
    return render();
  }
  const f = F(); if (!f?.wgItems || f.kind !== 'weigh' || f.busy) return;
  const days=f.wgItems[b.dataset.owner], day=days?.[index];
  if (wg==='time' || wg==='date') return wgPicker(f,day,wg,b);
  if (wg === 'pick') {
    st.multi = new Set(tgt().map(a=>a.id)); st.wq=''; f.weighPick=[...st.multi]; f.step='who';
  }
  if (wg === 'unit') f.wgUnit=value;
  if (wg === 'add' && !f.edit) days.push(wgDay(wgNext(days)));
  if (wg === 'remove' && days.length>1) {
    if (day.weight.trim() && !await askConfirm(L('Usunąć pomiar?','Убрать замер?','Remove measurement?'),day.date,L('Usuń','Убрать','Remove'),true)) return;
    days.splice(+index,1);
  }
  f.err=''; render();
  if (wg==='add') {
    const inputs=[...document.querySelectorAll('[data-wcell]')].filter(x=>x.dataset.owner===b.dataset.owner);
    inputs[inputs.length-1]?.focus();
  }
},true);

// Validate the whole sheet before sending a single atomic insert.
function wgRows(f, animals) {
  const out=[], seen=new Set(), via=f.target==='place' ? plById(f.plc)?.name : '';
  if (!animals.length) throw Error(L('Zaznacz zwierzęta','Выбери животных','Select animals'));
  const batches=new Map();
  for (const a of animals) {
    for (const d of f.wgItems[a.id] || []) {
      const at = new Date(d.date+'T'+(d.time || '12:00'));
      const raw=String(d.weight).trim().replace(',','.');
      if (!raw) continue;
      const weight=Number(raw);
      if (!/^\d*\.?\d+$/.test(raw) || !Number.isFinite(weight) || weight<=0)
        throw Error(anLine(a)+' · '+d.date+' · '+L('Sprawdź masę','Проверь вес','Check weight'));
      if (!Number.isFinite(+at) || ymd(+at)!==d.date || d.date>ymd(Date.now()) || (d.time && localDT(+at).slice(11,16)!==d.time))
        throw Error(L('Sprawdź datę i godzinę','Проверь дату и время','Check date and time'));
      const key=a.id+'/'+d.date+'/'+d.time;
      if (seen.has(key)) throw Error(L('Powtórzona data. Dodaj godzinę.','Дата повторяется. Укажи время.','Repeated date. Specify a time.'));
      seen.add(key);
      if (!batches.has(d.date)) batches.set(d.date,uuid());
      const fields=f.edit ? {...f.fv} : {multiId:batches.get(d.date)};
      if (via) fields.via=via;
      if (!d.time) fields.nt=1; else delete fields.nt;
      Object.assign(fields,{w:weight,wu:f.wgUnit});
      out.push({id:f.edit?.id || uuid(),type:'obs',created_by:me,bird:a.name,species_id:a.species_id || null,
        department:writeDepartment(a.department,f),event_at:at.toISOString(),f:{...fields,k:'weigh'},note:fullNote(a,f)});
    }
  }
  if (!out.length) throw Error(L('Wpisz masę','Впиши вес','Enter the weight'));
  return out;
}
const _saveFormWg = saveForm;
saveForm = async function () {
  const f=F();
  if (!f || f.kind!=='weigh') return _saveFormWg();
  if (f.busy || !canWrite()) return;
  let rows;
  try { rows=wgRows(f,tgt()); }
  catch(e) { f.err=e.message || errText(e); return render(); }
  f.busy=1; f.err=''; render();
  try {
    if (f.edit) {
      if (!canEditRec(f.edit)) throw Error();
      const row=rows[0];
      await updateRecord(f.edit,row.f,row.note,Date.parse(row.event_at));
    } else {
      must(await sb.from('records').insert(rows));
      const known=new Set(D.rec.map(r=>r.id));
      for (const row of rows) if (!known.has(row.id)) D.rec.push(fromRec({...row,created_at:new Date().toISOString()}));
    }
  } catch(e) { f.busy=0; f.err=errText(e); return render(); }
  store.set(wgKey(),rows[0].f.wu);
  let failed=false;
  for (const file of f.files || []) for (const row of rows) {
    try { await uploadPhoto(file,'record',row.id); } catch { failed=true; }
  }
  if (f.files?.length) await ensureUrls(D.ph.map(p=>thumbOf(p.path))).catch(()=>{});
  if (st.add===f) { st.add=null; st.multi=new Set(); }
  const msg=L('Zapisane pomiary','Сохранено замеров','Measurements saved')+': '+rows.length;
  toast(msg+(failed?L('. Nie wszystkie pliki dodano.','. Не все файлы загрузились.','. Some files failed to upload.'):''),
    f.edit ? undefined : {recs:rows.map(r=>r.id),patches:[]});
  render();
};
