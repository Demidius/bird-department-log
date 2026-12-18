// planntf.js — v2: reminders (push) for regular procedures (plans.js, notify.js; loads after weigh.js, before main.js).
// «Remind me» in the record card of a regular procedure and in its form: a subscription 'task' on the plan record with the time (opts.at).
// The server (Edge Function notify) sends it at that time on a one-day task's day, on the first and the last day of a period, and every day
// while overdue — while some of its animals are still to do. The bell in «Now» and the «tasks» option of animal / enclosure bells work as for other tasks.
const pnOn = r => !!r && r.k === 'plan' && !plEnded(r);
const pnSub = () => L('w dni zadania o ', 'в дни задачи в ', 'on the task days at ');
const pnFix = h => h.replace(/(codziennie o |каждый день в |daily at )/g, pnSub()).replace(/ · (następne|следующее|next) [^<]*/, ''); // ntfTaskBlock words it for daily tasks (and counts its «next» daily)
// record card of a plan
const _recCardPn = recCard;
recCard = function () {
  const h = _recCardPn(), r = D.rec.find(x => x.id === st.rec); if (!NTF.on || !pnOn(r) || h.includes('data-ntf-task=') || h.includes('data-ntk="rec"')) return h; // the card's reminder row (notify.js) already holds it
  const b = `<div class="ntcard">${pnFix(ntfTaskBlock(r.id))}</div>`, i = h.indexOf('<div class="scroll">');
  const j = [h.indexOf('<div class="bl-row" style="gap:6px;margin-top:10px"><button class="bl-btn" style="flex:1" data-editrec', i), h.indexOf('<div class="sec">', i)].filter(v => v > i).sort((a, c) => a - c)[0];
  return j ? h.slice(0, j) + b + h.slice(j) : h;
};
// the plan form: the same chips «Przypominaj: Ja · colleagues» with the time; after saving, the subscriptions for the new plan
function pnFormBlock() {
  const f = F(); if (!NTF.on || !f || f.kind !== 'plan' || f.edit) return '';
  const o = f.ntf || {}, on = !!o.on, who = new Set(o.who || []), any = on || who.size > 0;
  const meChip = `<button type="button" class="bl-chip phrase" data-pn-form="1" aria-pressed="${on}">${on ? ic('bell', 14, 2.4) : ''}${L('Ja', 'Мне', 'Me')}</button>`;
  const dep = (Array.isArray(f.fv.ani) && f.fv.ani.length && anById(f.fv.ani[0]) && anById(f.fv.ani[0]).department) || f.department || 'ptaszarnia';
  return ntfCompact(f, `${ntfWho('data-pn-fw', ntfPeople(dep), who, L('Komu', 'Кому', 'Who'), meChip)}
  ${any ? `<label class="ntat"><span>${L('Godzina', 'Время', 'Time')}</span><input type="time" class="inp" data-pn-at="1" value="${esc(o.at || '09:00')}"></label>` : ''}`, any, pnSub() + (o.at || '09:00'));
}
const _planFormPn = planForm;
planForm = function () { const h = _planFormPn(), b = pnFormBlock(), i = h.indexOf('<p class="err" id="ferr"'); return b && i >= 0 ? h.slice(0, i) + b + h.slice(i) : h; };
const _addRecordPn = addRecord;
addRecord = async function (kind) {
  const f = st.add, o = f && f.kind === 'plan' && !f.edit && f.ntf, want = kind === 'plan' && !!(o && o.on), who = kind === 'plan' && o ? [...(o.who || [])] : [];
  const r = await _addRecordPn.apply(this, arguments);
  if (want) { try { await ntfPut('task', r.id, {at: o.at || '09:00'}); if (!ntfThis()) await ntfEnable(); } catch (x) {} }
  if (r) for (const u of who) await ntfGive(u, 'task', r.id, {at: o.at || '09:00'});
  return r;
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-pn-form],[data-pn-fw]'), f = F(); if (!b || !f) return;
  e.preventDefault(); e.stopImmediatePropagation();
  f.ntf = Object.assign({at: '09:00'}, f.ntf);
  if (b.dataset.pnFw) { const w = new Set(f.ntf.who || []); w.has(b.dataset.pnFw) ? w.delete(b.dataset.pnFw) : w.add(b.dataset.pnFw); f.ntf.who = [...w]; } else f.ntf.on = !f.ntf.on;
  render();
}, true);
document.addEventListener('change', e => { const t = e.target, f = F(); if (f && t.dataset && t.dataset.pnAt && /^\d\d:\d\d$/.test(t.value)) { f.ntf = Object.assign(f.ntf || {}, {at: t.value}); setTimeout(render, 0); } });
