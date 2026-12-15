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
// One column per date, with a weight per animal. Keep draft values keyed by card id.
const wgKey = () => 'v2weight-unit-' + me;
const wgDay = date => ({date, time:'', weights:{}});
function wgInit(f) {
  if (f.weighDays) return;
  const r = f.edit, day = wgDay(ymd(r ? r.at : Date.now()));
  if (r) {
    day.weights[f.ani] = String(r.f.w ?? '');
    day.time = r.f.nt ? '' : localDT(r.at).slice(11,16);
  }
  f.weighDays = [day];
  f.wgUnit = r ? r.f.wu || 'kg' : store.get(wgKey()) === 'g' ? 'g' : 'kg';
}
function wgNext(days) {
  const dates = days.map(d => d.date).filter(Boolean).sort(), today = ymd(Date.now());
  if (!dates.length) return today;
  const shift = (date, n) => { const d = new Date(date+'T12:00'); d.setDate(d.getDate()+n); return ymd(d); };
  const next = shift(dates[dates.length-1],1);
  return next <= today ? next : shift(dates[0],-1);
}
function wgTable(f, list) {
  const days = f.weighDays, unit = f.wgUnit;
  const units = ['g','kg'].map(u => `<button data-wg="unit" data-value="${u}" aria-pressed="${u===unit}">${u}</button>`).join('');
  const head = days.map((d,i) => `<th scope="col">
    <div><input type="date" aria-label="${L('Data','Дата','Date')} ${i+1}" data-wdate="${i}" value="${esc(d.date)}" max="${ymd(Date.now())}">
    ${days.length>1 ? `<button data-wg="remove" data-index="${i}" aria-label="${L('Usuń datę','Удалить дату','Remove date')} ${esc(d.date)}">${ic('x',15)}</button>` : ''}</div>
    ${d.time || d.show ? `<div><input type="time" aria-label="${L('Godzina','Время','Time')}" data-wtime="${i}" value="${esc(d.time)}"><button data-wg="clear" data-index="${i}" aria-label="${L('Usuń godzinę','Убрать время','Clear time')}">${ic('x',15)}</button></div>` : `<button data-wg="time" data-index="${i}">+ ${L('Godzina','Время','Time')}</button>`}
    </th>`).join('');
  const rows = list.map(a => {
    const name = [anLine(a), a.sex && sexSym(a.sex), a.ring && !anLine(a).includes(a.ring) && a.ring].filter(Boolean).join(' ');
    return `<tr><th scope="row">${esc(name)}</th>${days.map((d,i)=>`<td><input inputmode="decimal" autocomplete="off" placeholder="0,00" data-wcell="${i}" data-owner="${esc(a.id)}" value="${esc(d.weights[a.id] ?? '')}" aria-label="${esc(name+' · '+d.date+' · '+unit)}"></td>`).join('')}</tr>`;
  }).join('');
  return `<div class="bl-row"><b style="flex:1">${L('Masa','Вес','Weight')}</b><div class="seg2">${units}</div></div>
    <div class="wg-grid"><table><thead><tr><th>${L('Zwierzę','Животное','Animal')} · ${unit}</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>
    ${f.edit?'':`<button class="bl-btn wide" data-wg="add">${ic('plus',17)}${L('Dodaj datę','Добавить дату','Add date')}</button>
      <small class="tip">${L('Puste pola masy zostaną pominięte.','Пустые поля веса пропускаются.','Blank weights are skipped.')}</small>`}`;
}
const _genericFormWg = genericForm;
genericForm = function () {
  const f = F(); if (!f || f.kind !== 'weigh') return _genericFormWg();
  wgInit(f);
  const target = targetChip(!!f.edit).replace('data-step="who"','data-wg="pick"');
  const media = whenPhoto().replace(/<span class="atwrap">[\s\S]*?<\/span>(?=<label|<\/div>$)/,'');
  return `<div class="formbody wg-form">${target}${wgTable(f,tgt())}
    <label class="bl-field"><span>${descLbl()}</span>${area('note', f.note)}</label>${perAnimal()}${media}</div>${saveBtn()}`;
};
document.addEventListener('input', e => {
  const f = F(), t = e.target, d = t.dataset;
  if (!f?.weighDays || f.kind !== 'weigh' || f.busy || !d) return;
  if (d.wcell != null) f.weighDays[d.wcell].weights[d.owner] = t.value;
  if (d.wdate != null) f.weighDays[d.wdate].date = t.value;
  if (d.wtime != null) f.weighDays[d.wtime].time = t.value;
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
  const f = F(); if (!f?.weighDays || f.kind !== 'weigh' || f.busy) return;
  const days = f.weighDays, day = days[index], x = document.querySelector('.wg-grid')?.scrollLeft || 0;
  if (wg === 'pick') {
    st.multi = new Set(tgt().map(a=>a.id)); st.wq=''; f.weighPick=[...st.multi]; f.step='who';
  }
  if (wg === 'unit') f.wgUnit=value;
  if (wg === 'add' && !f.edit) days.push(wgDay(wgNext(days)));
  if (wg === 'remove' && days.length>1) {
    if (Object.values(day.weights).some(Boolean) && !await askConfirm(L('Usunąć datę i pomiary?','Убрать дату и замеры?','Remove date and weights?'),day.date,L('Usuń','Убрать','Remove'),true)) return;
    days.splice(+index,1);
  }
  if (wg === 'time') day.show=true;
  if (wg === 'clear') { day.show=false; day.time=''; }
  f.err=''; render();
  const grid=document.querySelector('.wg-grid');
  if (grid) grid.scrollLeft=wg==='add'?grid.scrollWidth:x;
},true);

// Validate the whole sheet before sending a single atomic insert.
function wgRows(f, animals) {
  const out=[], seen=new Set(), via=f.target==='place' ? plById(f.plc)?.name : '';
  if (!animals.length) throw Error(L('Zaznacz zwierzęta','Выбери животных','Select animals'));
  for (const d of f.weighDays) {
    const at = new Date(d.date+'T'+(d.time || '12:00'));
    const col = uuid();
    for (const a of animals) {
      const raw=String(d.weights[a.id]??'').trim().replace(',','.');
      if (!raw) continue;
      const weight=Number(raw);
      if (!/^\d*\.?\d+$/.test(raw) || !Number.isFinite(weight) || weight<=0)
        throw Error(anLine(a)+' · '+d.date+' · '+L('Sprawdź masę','Проверь вес','Check weight'));
      if (!Number.isFinite(+at) || ymd(+at)!==d.date || d.date>ymd(Date.now()) || (d.time && localDT(+at).slice(11,16)!==d.time))
        throw Error(L('Sprawdź datę i godzinę','Проверь дату и время','Check date and time'));
      const key=a.id+'/'+d.date+'/'+d.time;
      if (seen.has(key)) throw Error(L('Powtórzona data. Dodaj godzinę.','Дата повторяется. Укажи время.','Repeated date. Specify a time.'));
      seen.add(key);
      const fields=f.edit ? {...f.fv} : {multiId:col};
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
