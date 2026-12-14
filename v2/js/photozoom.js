// photozoom.js — zoom and full screen in every photo viewer (.lbx).
// Zoom: two fingers (pinch), mouse wheel, double tap / double click (2.5× at that point, again — back). When zoomed the photo
// moves with a finger / the mouse, and a swipe does not change the photo. Zoom resets when another photo opens.
// Full screen: button next to «download»; the photo fills the whole screen (also the browser's own full screen where it is
// allowed). It stays on while you go through the photos and ends when the viewer closes or with the same button / Esc.
const PZ_MAX = 5, PZ_STEP = 2.5;
let pzA = {x: 0, y: 0}, pzLast = '', pz = {src: '', s: 1, x: 0, y: 0}, pzFull = false, pzPtr = new Map(), pzG = null, pzMoved = 0, pzTap = null;
const pzImg = () => document.querySelector('#app .lbx .lbimg img');
const pzBusy = () => pz.s > 1.01 || pzPtr.size > 1;
// keep the photo inside the screen: no empty band where it is bigger than the window
function pzClamp(im) {
  if (pz.s <= 1) { pz.s = 1; pz.x = 0; pz.y = 0; return; }
  const w = im.offsetWidth * pz.s, h = im.offsetHeight * pz.s, mx = Math.max(0, (w - innerWidth) / 2) + im.offsetWidth * 0.1, my = Math.max(0, (h - innerHeight) / 2) + im.offsetHeight * 0.1;
  pz.x = Math.min(mx, Math.max(-mx, pz.x)); pz.y = Math.min(my, Math.max(-my, pz.y));
}
function pzApply(anim) {
  const im = pzImg(); if (!im) return; pzClamp(im);
  pzA = {x: pz.x, y: pz.y};
  im.style.transition = anim ? 'transform .2s ease-out' : 'none';
  im.style.transform = pz.s > 1 ? `translate(${pz.x}px,${pz.y}px) scale(${pz.s})` : '';
  const box = im.closest('.lbx'); if (box) box.classList.toggle('pzon', pz.s > 1);
}
// zoom to scale s keeping the screen point (cx, cy) under the finger / cursor
function pzZoomAt(s, cx, cy, anim) {
  const im = pzImg(); if (!im) return; s = Math.min(PZ_MAX, Math.max(1, s));
  const r = im.getBoundingClientRect(), ox = r.left + r.width / 2 - pzA.x, oy = r.top + r.height / 2 - pzA.y, k = s / pz.s;
  pz.x = (cx - ox) - k * (cx - ox - pz.x); pz.y = (cy - oy) - k * (cy - oy - pz.y); pz.s = s; pzApply(anim);
}
async function pzSetFull(on) {
  pzFull = on; document.documentElement.classList.toggle('pzfull', on);
  const d = document, el = d.documentElement;
  try {
    if (on && !d.fullscreenElement && el.requestFullscreen) await el.requestFullscreen({navigationUI: 'hide'});
    else if (!on && d.fullscreenElement) await d.exitFullscreen();
  } catch (x) { /* iPhone: no browser full screen, the viewer still fills the window */ }
  pzDecorate(); pz.x = 0; pz.y = 0; pzApply();
}
const PZ_FS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const PZ_FSX = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
function pzDecorate() {
  const box = document.querySelector('#app .lbx'), im = pzImg();
  if (!box) { pzPtr.clear(); pzG = null; pz = {src: '', s: 1, x: 0, y: 0}; if (pzFull) pzSetFull(false); return; }
  const fs = box.querySelector('.lbfs'), lbl = pzFull ? L('Zamknij pełny ekran', 'Выйти из полноэкранного режима', 'Exit full screen') : L('Pełny ekran', 'На весь экран', 'Full screen');
  if (fs) { fs.innerHTML = pzFull ? PZ_FSX : PZ_FS; fs.setAttribute('aria-label', lbl); }
  else box.insertAdjacentHTML('beforeend', `<button class="bl-x lbfs" data-pzfs="1" aria-label="${lbl}">${pzFull ? PZ_FSX : PZ_FS}</button>`);
  if (!im) return;
  im.draggable = false; const src = im.getAttribute('src') || '';
  if (src !== pz.src) { pz = {src, s: 1, x: 0, y: 0}; pzA = {x: 0, y: 0}; }
  pzApply();
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function (...a) { const out = _r.apply(this, a); pzDecorate(); queueMicrotask(pzDecorate); return out; }; });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && pzFull) { pzFull = false; document.documentElement.classList.remove('pzfull'); pzDecorate(); pzApply(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && pzFull && !document.fullscreenElement) { e.preventDefault(); pzSetFull(false); } });
addEventListener('click', e => {
  if (e.target.closest('[data-pzfs]')) { e.preventDefault(); e.stopImmediatePropagation(); pzSetFull(!pzFull); return; }
  // after moving / pinching the photo the click is not a «tap next to the photo»
  if (pzMoved && e.target.closest('#app .lbx') && !e.target.closest('button')) { e.preventDefault(); e.stopImmediatePropagation(); pzMoved = 0; }
}, true);
document.addEventListener('wheel', e => {
  const im = pzImg(); if (!im || !e.target.closest('#app .lbx')) return; e.preventDefault();
  pzZoomAt(pz.s * Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0018)), e.clientX, e.clientY);
}, {passive: false});
document.addEventListener('dblclick', e => {
  if (pzLast === 'touch' || !e.target.closest('#app .lbx .lbimg img')) return; e.preventDefault();
  pzZoomAt(pz.s > 1.01 ? 1 : PZ_STEP, e.clientX, e.clientY, true);
});
document.addEventListener('pointerdown', e => {
  pzMoved = 0; const im = pzImg(); if (!im || !e.target.closest('#app .lbx .lbimg')) return;
  pzLast = e.pointerType; pzPtr.set(e.pointerId, {x: e.clientX, y: e.clientY}); pzMoved = 0;
  if (e.pointerType === 'mouse' && pz.s <= 1) return;
  if (pzPtr.size === 1 && e.pointerType === 'touch') {  // double tap
    const now = Date.now(); if (pzTap && now - pzTap.t < 300 && Math.hypot(e.clientX - pzTap.x, e.clientY - pzTap.y) < 30) { pzTap = null; pzZoomAt(pz.s > 1.01 ? 1 : PZ_STEP, e.clientX, e.clientY, true); pzMoved = 1; return; }
    pzTap = {t: now, x: e.clientX, y: e.clientY};
  }
  pzStart();
});
function pzStart() {
  const p = [...pzPtr.values()];
  if (p.length >= 2) pzG = {d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, s: pz.s, cx: (p[0].x + p[1].x) / 2, cy: (p[0].y + p[1].y) / 2, x: pz.x, y: pz.y};
  else if (p.length === 1 && pz.s > 1) pzG = {px: p[0].x, py: p[0].y, x: pz.x, y: pz.y};
  else pzG = null;
}
document.addEventListener('pointermove', e => {
  if (!pzPtr.has(e.pointerId)) return; pzPtr.set(e.pointerId, {x: e.clientX, y: e.clientY}); if (!pzG) return;
  const p = [...pzPtr.values()];
  if (pzG.d && p.length >= 2) {
    const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), cx = (p[0].x + p[1].x) / 2, cy = (p[0].y + p[1].y) / 2;
    pz.x = pzG.x; pz.y = pzG.y; pz.s = pzG.s; pzZoomAt(pzG.s * d / pzG.d, pzG.cx, pzG.cy); pz.x += cx - pzG.cx; pz.y += cy - pzG.cy; pzApply(); pzMoved = 1;
  } else if (pzG.px != null) {
    const dx = e.clientX - pzG.px, dy = e.clientY - pzG.py; if (Math.abs(dx) + Math.abs(dy) > 4) pzMoved = 1;
    pz.x = pzG.x + dx; pz.y = pzG.y + dy; pzApply();
  }
});
const pzEnd = e => { if (!pzPtr.delete(e.pointerId)) return; if (pz.s < 1.05 && pzPtr.size === 0) { pz.s = 1; pzApply(true); } pzStart(); };
document.addEventListener('pointerup', pzEnd); document.addEventListener('pointercancel', pzEnd);
document.head.insertAdjacentHTML('beforeend', `<style>
.lbx{overflow:hidden}
.lbx .lbimg img{touch-action:none;cursor:zoom-in;will-change:transform;-webkit-user-drag:none;user-select:none}
.lbx.pzon .lbimg img{cursor:grab}.lbx.pzon .lbimg img:active{cursor:grabbing}
.lbx.pzon .lbcap,.lbx.pzon .psnav{opacity:0;pointer-events:none}
.lbx .lbfs{position:absolute;top:14px;right:118px;background:rgba(255,255,255,.16)!important;color:#fff!important;z-index:3}
html.pzfull #app .lbx{position:fixed!important;inset:0!important;z-index:95!important;padding:0!important;background:#000!important;-webkit-backdrop-filter:none;backdrop-filter:none}
html.pzfull #app .lbx .lbimg{width:100vw;height:100vh;height:100dvh;display:flex;align-items:center;justify-content:center}
html.pzfull #app .lbx .lbimg img{max-width:100vw!important;max-height:100vh!important;max-height:100dvh!important;border-radius:0!important;box-shadow:none!important}
html.pzfull #app .lbx .lbcap{position:absolute;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom))}
html.pzfull #app .lbx .bl-x,html.pzfull #app .lbx .pscount{top:calc(14px + env(safe-area-inset-top))}
</style>`);
