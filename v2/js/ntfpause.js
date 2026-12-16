// ntfpause.js — «Urlop od powiadomień»: an account can pause all its pushes (every device) for some days; afterwards they come
// back by themselves. Stored in notify_pause (one row per account: until = the moment they come back, at 00:00 of that day;
// migration 20261216_notify_pause.sql); the Edge Function «notify» sends nothing to an account while until is in the future.
// What falls into the pause is not delivered later. Screen «Powiadomienia»: at the top, chips «Jutro / 3 / 7 / 14 dni» or a date;
// while paused: «wstrzymane — wrócą …» and «Wznów teraz». The «Powiadomienia» row in «Więcej» says it too.
// Without the table (site before the migration) — nothing is shown.
const NTP = {on: false, until: 0, busy: false};
const ntpActive = () => NTP.on && NTP.until > Date.now();
const ntpDay = n => today0() + n * DAY + DAY / 2; // noon of day n (DST-safe), then midnight
const ntpAt = n => midnight(ntpDay(n));
const _loadNtfP = LOAD.ntf;
LOAD.ntf = async function () {
  await _loadNtfP.apply(this, arguments);
  try { const {data, error} = await sb.from('notify_pause').select('*').eq('user_id', me);
    NTP.on = !error; NTP.until = !error && data && data[0] ? new Date(data[0].until).getTime() : 0; } catch (x) { NTP.on = false; }
};
async function ntpSet(until) {
  if (NTP.busy) return; NTP.busy = true;
  try {
    must(await sb.from('notify_pause').delete().eq('user_id', me));
    if (until) must(await sb.from('notify_pause').insert({user_id: me, until: new Date(until).toISOString()}).select().single());
    NTP.until = until || 0;
    toast(until ? L('Urlop od powiadomień do ', 'Отпуск от уведомлений до ', 'Notifications paused until ') + fDay(until - 1) : L('Powiadomienia wznowione', 'Уведомления снова включены', 'Notifications resumed'));
  } catch (x) { toast(errText(x)); } finally { NTP.busy = false; render(); }
}
function ntpBlock() {
  if (!NTP.on) return '';
  const moon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  if (ntpActive()) return `<div class="ntpause on"><div class="ntph"><span class="mic2">${moon}</span><span class="mt"><b>${L('Urlop od powiadomień', 'Отпуск от уведомлений', 'Notifications paused')}</b>`
    + `<small>${L('nic nie przyjdzie do końca dnia ', 'ничего не придёт до конца дня ', 'nothing arrives until the end of ')}${esc(fDay(NTP.until - 1))} · ${L('wrócą same ', 'вернутся сами ', 'back by themselves ')}${esc(fDay(NTP.until))}</small></span></div>`
    + `<button class="bl-btn wide" data-ntp="0" ${NTP.busy ? 'disabled' : ''}>${ic('bell', 18)}${L('Wznów teraz', 'Включить сейчас', 'Resume now')}</button></div>`;
  const opt = [[1, L('Do jutra', 'До завтра', 'Until tomorrow')], [3, L('3 dni', '3 дня', '3 days')], [7, L('7 dni', '7 дней', '7 days')], [14, L('14 dni', '14 дней', '14 days')]];
  return `<div class="ntpause"><div class="ntph"><span class="mic2">${moon}</span><span class="mt"><b>${L('Urlop od powiadomień', 'Отпуск от уведомлений', 'Pause notifications')}</b>`
    + `<small>${L('kilka dni bez powiadomień na żadnym urządzeniu — potem wrócą same', 'несколько дней без уведомлений ни на одном устройстве — потом вернутся сами', 'a few days without notifications on any device — then they come back by themselves')}</small></span></div>`
    + `<div class="bl-chips">${opt.map(([n, t]) => `<button type="button" class="bl-chip phrase" data-ntp="${n}" ${NTP.busy ? 'disabled' : ''}>${t}</button>`).join('')}</div>`
    + `<label class="ntat ntpdate"><span>${L('Do dnia (włącznie)', 'До дня (включительно)', 'Until (inclusive)')}</span><input type="date" class="inp" data-ntpdate="1" min="${ymd(ntpDay(0))}"></label></div>`;
}
const _ntfScreenP = ntfScreen;
ntfScreen = function () {
  const h = _ntfScreenP.apply(this, arguments), k = '<div class="scroll ntscr">', i = h.indexOf(k);
  return i < 0 ? h : h.slice(0, i + k.length) + ntpBlock() + h.slice(i + k.length);
};
const _moreScreenP = moreScreen;
moreScreen = function () {
  const h = _moreScreenP.apply(this, arguments); if (!ntpActive()) return h;
  const i = h.indexOf('data-scr="ntf"'), j = i < 0 ? -1 : h.indexOf('<span class="chev">', i); if (j < 0) return h;
  return h.slice(0, j) + `<em class="ntpbadge">${L('urlop do ', 'отпуск до ', 'paused until ')}${esc(fDate(NTP.until - 1))}</em>` + h.slice(j);
};
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-ntp]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const n = +b.dataset.ntp; ntpSet(n ? ntpAt(n) : 0);
}, true);
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset || !t.dataset.ntpdate || !t.value) return;
  const [y, m, d] = t.value.split('-').map(Number), until = new Date(y, m - 1, d + 1).getTime(); // back the day after
  if (until > Date.now()) ntpSet(until);
});
document.head.insertAdjacentHTML('beforeend', `<style>
.ntpause{display:flex;flex-direction:column;gap:12px;margin:4px 0 6px;padding:14px;border-radius:var(--radius-card);background:var(--card);box-shadow:var(--shadow-card)}
.ntpause.on{background:var(--dept-soft);box-shadow:inset 0 0 0 2px var(--dept)}
.ntpause.on .mic2{background:var(--dept);color:var(--on-group)}
.ntph{display:flex;align-items:center;gap:12px}.ntph .mt small{margin-top:2px}
.ntpause .bl-chip{min-height:38px}
.ntpdate{display:flex;align-items:center;gap:10px}.ntpdate>span{font:600 13px/1.2 var(--font-text);color:var(--muted)}.ntpdate .inp{flex:1;max-width:220px;min-height:42px}
.mrow em.ntpbadge{padding:3px 9px;border-radius:999px;background:var(--dept-soft);color:var(--dept);font-size:12px;white-space:nowrap}
</style>`);
