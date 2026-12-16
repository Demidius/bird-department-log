// updcheck.js — «Jest nowa wersja»: while the app stays open (a computer tab left open for days, a phone app in the background), it
// checks whether a new version was published: every 5 minutes and when the tab / app comes back (at most once a minute).
// The version is the CACHE name in sw.js (it changes with every release). A new one: a bar at the bottom «Jest nowa wersja · Odśwież».
// Nothing reloads by itself (a half-filled form is not lost); «Odśwież» reloads, × hides the bar until the next version.
// Offline or in the prototype (no sw.js) it does nothing.
const UPD = {base: null, seen: null, last: 0, busy: false};
async function updVersion() {
  const res = await fetch('sw.js?u=' + Date.now(), {cache: 'no-store'});
  if (!res.ok) return null;
  const m = /const CACHE = '([^']+)'/.exec(await res.text());
  return m ? m[1] : null;
}
async function updCheck(force) {
  if (window.__PROTO || UPD.busy || (!force && Date.now() - UPD.last < 60000) || !navigator.onLine) return;
  UPD.busy = true; UPD.last = Date.now();
  try {
    const v = await updVersion(); if (!v) return;
    if (!UPD.base) { UPD.base = v; return; }
    if (v !== UPD.base && v !== UPD.seen) { updBar(v); try { const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration(); if (reg) reg.update(); } catch (x) {} }
  } catch (x) { /* offline */ } finally { UPD.busy = false; }
}
function updBar(v) {
  if (document.getElementById('updbar')) return;
  const host = document.getElementById('shell') || document.body;
  host.insertAdjacentHTML('beforeend', `<div id="updbar" class="updbar" role="status" data-v="${esc(v)}"><span>${L('Jest nowa wersja', 'Вышла новая версия', 'A new version is available')}</span>`
    + `<button type="button" class="updgo" data-upd="go">${L('Odśwież', 'Обновить', 'Reload')}</button><button type="button" class="updx" data-upd="x" aria-label="${L('Zamknij', 'Закрыть', 'Close')}">×</button></div>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-upd]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const bar = document.getElementById('updbar');
  if (b.dataset.upd === 'go') location.reload();
  else { if (bar) UPD.seen = bar.dataset.v; if (bar) bar.remove(); }
}, true);
addEventListener('load', () => { updCheck(true); setInterval(() => updCheck(true), 5 * 60000); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) updCheck(); });
addEventListener('focus', () => updCheck());
addEventListener('online', () => updCheck(true));
document.head.insertAdjacentHTML('beforeend', `<style>
.updbar{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(96px + env(safe-area-inset-bottom));z-index:70;display:flex;align-items:center;gap:8px;
  width:max-content;max-width:calc(100% - 24px);padding:6px 6px 6px 16px;border-radius:14px;background:var(--fab);color:var(--on-fab);box-shadow:var(--shadow-sheet);font:600 14px/1.2 var(--font-text)}
.updbar span{flex:1}
.updbar button{min-height:40px;border:0;border-radius:10px;cursor:pointer;font:800 14px/1 var(--font-text)}
.updbar .updgo{padding:0 14px;background:var(--accent);color:var(--on-accent)}
.updbar .updx{width:40px;background:color-mix(in srgb,var(--on-fab) 16%,transparent);color:var(--on-fab);font-size:20px}
@media (min-width:700px) and (min-height:500px){.updbar{bottom:20px}}
</style>`);
