// photoswipe.js — photo viewer: swipe left / right (or the arrows on a computer, keyboard ← →) goes to the next / previous
// photo of the same card. Record card viewer (st.lbx = path, photos of st.rec) and card / place / species viewer (st.ph index
// in photosFor). A counter «2 / 5» shows where you are; at the ends it stops.
// Every viewer (also the round card photo, st.fview) has a «download» button next to «×»: the full photo is saved as a file.
function psList() {
  if (st.lbx) { const r = D.rec.find(x => x.id === st.rec); const l = r ? phOf('record', r.id).map(p => p.path) : []; return {kind: 'rec', n: l.length, i: l.indexOf(st.lbx), l}; }
  if (st.ph >= 0) { const kind = st.scr === 'pcard' ? 'pl' : st.scr === 'scard' ? 'sp' : 'an', id = kind === 'pl' ? st.plc : kind === 'sp' ? st.sp : st.ani;
    const l = photosFor(kind, id); return {kind, n: l.length, i: st.ph, l}; }
  return null;
}
let psDir = 0;
async function psGo(step) {
  const s = psList(); if (!s || s.n < 2) return;
  const j = s.i + step; if (j < 0 || j >= s.n) return;
  psDir = step;
  if (s.kind === 'rec') { st.lbx = s.l[j]; await ensureUrls([st.lbx]); }
  else { st.ph = j; const x = s.l[j]; if (x && x.p) await ensureUrls([x.p.path]); }
  render();
}
// the photo shown now: full-size address and a file name
function psCurrent() {
  if (st.fview) { const r = frRow(st.fview); return {url: frSrc(st.fview, true), path: r && r.path, when: r && r.created_at}; }
  const s = psList(); if (!s || s.i < 0) return null;
  if (s.kind === 'rec') { const p = D.ph.find(x => x.path === st.lbx); return {url: urls.get(st.lbx), path: st.lbx, when: p && p.created_at}; }
  const x = s.l[s.i]; return x ? {url: phUrl(x, true) || phUrl(x), path: x.p && x.p.path, when: x.p && x.p.created_at} : null;
}
async function psDownload() {
  const c = psCurrent(); if (!c || !c.url) return toast(L('Zdjęcie jeszcze się ładuje', 'Фото ещё загружается', 'The photo is still loading'));
  const ext = ((c.path || c.url).split('?')[0].match(/\.(jpe?g|png|webp|gif)$/i) || [, 'jpg'])[1];
  const name = `${APP_NAME}-${ymd(c.when ? new Date(c.when).getTime() : Date.now())}-${String(c.path || '').split('/').pop().replace(/\.[^.]+$/, '').slice(0, 8) || 'foto'}.${ext}`;
  try {
    const r = await fetch(c.url); if (!r.ok) throw new Error(r.status);
    const u = URL.createObjectURL(await r.blob()), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 4000); toast(L('Zdjęcie pobrane', 'Фото скачано', 'Photo downloaded'));
  } catch (x) { window.open(c.url, '_blank', 'noopener'); }
}
const PS_DL = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
// download button, counter and arrows after every render
function psDecorate() {
  document.querySelectorAll('#app .lbx').forEach(b => { if (!b.querySelector('.lbdl')) b.insertAdjacentHTML('beforeend', `<button class="bl-x lbdl" data-psdl="1" aria-label="${L('Pobierz zdjęcie', 'Скачать фото', 'Download photo')}">${PS_DL}</button>`); });
  const s = psList(), box = document.querySelector('#app .lbx:not(.frview)'); if (!s || !box || s.n < 2 || s.i < 0 || box.querySelector('.pscount')) return;
  box.insertAdjacentHTML('beforeend', `<span class="pscount">${s.i + 1} / ${s.n}</span>`
    + (s.i > 0 ? `<button class="psnav prev" data-psgo="-1" aria-label="${L('Poprzednie zdjęcie', 'Предыдущее фото', 'Previous photo')}">${ic('back', 22, 2.4)}</button>` : '')
    + (s.i < s.n - 1 ? `<button class="psnav next" data-psgo="1" aria-label="${L('Następne zdjęcie', 'Следующее фото', 'Next photo')}">${ic('chev', 22, 2.4)}</button>` : ''));
  const im = box.querySelector('.lbimg img'); if (im && psDir) { im.classList.add(psDir > 0 ? 'psin-r' : 'psin-l'); psDir = 0; }
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function (...a) { const out = _r.apply(this, a); psDecorate(); return out; }; });
document.addEventListener('click', e => { if (!e.target.closest('[data-psdl]')) return; e.preventDefault(); e.stopImmediatePropagation(); psDownload(); }, true);
document.addEventListener('click', e => { const b = e.target.closest('[data-psgo]'); if (!b) return; e.preventDefault(); e.stopImmediatePropagation(); psGo(+b.dataset.psgo); }, true);
document.addEventListener('keydown', e => { if (!psList() || st.frame) return; if (e.key === 'ArrowRight') { e.preventDefault(); psGo(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); psGo(-1); } });
// swipe: one finger, mostly sideways, at least 50 px
let psT = null;
document.addEventListener('touchstart', e => { psT = e.touches.length === 1 && e.target.closest('#app .lbx:not(.frview)') && !st.frame ? {x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now()} : null; }, {passive: true});
document.addEventListener('touchmove', e => { if (psT && e.touches.length > 1) psT = null; }, {passive: true});
document.addEventListener('touchend', e => {
  if (!psT) return; if (typeof pzBusy === 'function' && pzBusy()) { psT = null; return; } const t = e.changedTouches[0], dx = t.clientX - psT.x, dy = t.clientY - psT.y; psT = null;
  if (Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.5) psGo(dx < 0 ? 1 : -1);
}, {passive: true});
document.head.insertAdjacentHTML('beforeend', `<style>
.lbx .pscount{position:absolute;top:calc(14px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);padding:5px 12px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font:600 13px var(--font-text);z-index:3}
.lbx .psnav{position:absolute;top:50%;transform:translateY(-50%);width:44px;height:44px;border-radius:50%;border:0;background:rgba(0,0,0,.5);color:#fff;display:none;align-items:center;justify-content:center;z-index:3;cursor:pointer}
.lbx .lbdl{position:absolute;top:14px;right:66px;background:rgba(255,255,255,.16)!important;color:#fff!important;z-index:3}
.lbx .psnav.prev{left:12px}.lbx .psnav.next{right:12px}
@media (hover:hover) and (pointer:fine){.lbx .psnav{display:flex}}
.lbimg img.psin-r{animation:psinR .18s ease-out}.lbimg img.psin-l{animation:psinL .18s ease-out}
@keyframes psinR{from{transform:translateX(40px);opacity:.3}}@keyframes psinL{from{transform:translateX(-40px);opacity:.3}}
@media (prefers-reduced-motion:reduce){.lbimg img.psin-r,.lbimg img.psin-l{animation:none}}
</style>`);
