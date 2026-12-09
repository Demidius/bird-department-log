// frame.js — v2: photos of the cards (loads after settings.js).
// Every photo in a card opens whole: the species photo (top of the species card), the round photo at the top of an animal /
// enclosure card, the photo tiles and the gallery (as before). The viewer has no black backing: the photo lies over the
// dimmed, blurred screen; a tap next to it closes it.
// «Frame» (crop button in the viewer, and on the species photo): choose the visible area — drag the photo, zoom 1–3×,
// «Centre» resets. Saved per photo for everyone: department photos in photos.pos, the species (Commons) photo in
// species.info.photo.pos — {x, y, z}: x, y = point in % that stays in view, z = zoom. Applied wherever the photo is shown
// (tiles, round avatars, journal, species photo). Who: those who can write; the species photo not when its field «photo»
// is locked (except the admin). The phone «back» button closes the frame window, then the viewer.

BirdLog.icons.crop = '<path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/>';
const frNorm = p => { p = p && typeof p === 'object' ? p : {}; const n = (v, a, b, d) => v != null && v !== '' && Number.isFinite(+v) ? Math.min(b, Math.max(a, +v)) : d;
  return {x: n(p.x, 0, 100, 50), y: n(p.y, 0, 100, 50), z: n(p.z, 1, 3, 1)}; };
const frPos = s => frNorm((spInfo(s).photo || {}).pos);
const frStyle = p => `object-position:${p.x}% ${p.y}%;transform:scale(${p.z});transform-origin:${p.x}% ${p.y}%`;
const frLocked = s => { const l = spInfo(s).locked || []; return !isAdmin() && (l.includes('photo') || l.includes('*')); };
// photo address → which photo it is
function frMap() {
  const m = new Map();
  for (const p of D.ph || []) for (const u of [urls.get(p.path), urls.get(thumbOf(p.path))]) if (u) m.set(u, {t: 'ph', id: p.id});
  for (const s of D.sp.values()) { const w = spInfo(s).photo; if (w && w.src) { m.set(w.src, {t: 'sp', id: s.id}); if (w.thumb) m.set(w.thumb, {t: 'sp', id: s.id}); } }
  return m;
}
const frRow = tg => tg.t === 'ph' ? (D.ph || []).find(p => p.id === tg.id) : spBy(tg.id);
const frGet = tg => { const r = frRow(tg); return !r ? null : tg.t === 'ph' ? frNorm(r.pos) : frPos(r); };
const frCan = tg => { const r = frRow(tg); return !!r && canWrite() && (tg.t === 'ph' || !frLocked(r)); };
const frSrc = (tg, full) => { const r = frRow(tg); if (!r) return ''; if (tg.t === 'sp') { const w = spInfo(r).photo || {}; return full ? w.src : (w.thumb || w.src); }
  return (full && urls.get(r.path)) || urls.get(thumbOf(r.path)) || urls.get(r.path) || ''; };
const frBtn = tg => frCan(tg) ? `<button class="bl-x lbframe" data-frt="${tg.t}" data-frid="${esc(tg.id)}" aria-label="${L('Kadr zdjęcia', 'Кадр фото', 'Photo frame')}">${ic('crop', 18)}</button>` : '';

// species card: the photo opens the viewer, crop button
const _speciesCardFr = speciesCard;
speciesCard = function () {
  let h = _speciesCardFr(); const s = spBy(st.sp), w = s && spInfo(s).photo; if (!w || !w.src) return h;
  const i = h.indexOf('<div class="sphero"><img '); if (i < 0) return h;
  const j = h.indexOf('>', i + 26) + 1, idx = photosFor('sp', s.id).findIndex(x => x.src === 'species' && x.url);
  const edit = frCan({t: 'sp', id: s.id}) ? `<button class="frbtn" data-frt="sp" data-frid="${s.id}" aria-label="${L('Kadr zdjęcia', 'Кадр фото', 'Photo frame')}">${ic('crop', 17)}</button>` : '';
  return h.slice(0, i) + `<div class="sphero"><button class="sphimg" ${idx >= 0 ? `data-ph="${idx}"` : ''} aria-label="${L('Pokaż całe zdjęcie', 'Показать фото целиком', 'Show the whole photo')}">${h.slice(i + 20, j)}</button>${edit}` + h.slice(j);
};

// overlay: viewer for the round card photo, and the frame window
function frLayer() {
  let h = '';
  const v = st.fview;
  if (v) { const u = frSrc(v, true), r = frRow(v);
    h += `<div class="lbx frview"><button class="bl-x lbc" data-fvclose="1" aria-label="×">${ic('x', 18)}</button><div class="lbimg">${u ? `<img src="${esc(u)}" alt="">` : ic('cam', 48)}</div>`
      + `<div class="lbcap"><b>${esc(v.t === 'sp' ? 'Wikimedia Commons' : L('Zdjęcie', 'Фото', 'Photo'))}</b><small>${r && v.t === 'ph' && r.created_at ? fDay(new Date(r.created_at).getTime()) : ''}</small></div></div>`; }
  const f = st.frame;
  if (f) { const src = frSrc(f, false) || frSrc(f, true);
    h += `<div class="frscrim" data-frclose="1"></div><div class="bl-sheet frsh"><div class="grip"></div><div class="head"><h3>${ic('crop', 20)}${L('Kadr zdjęcia', 'Кадр фото', 'Photo frame')}</h3><button class="bl-x" data-frclose="1">${ic('x', 18)}</button></div>
    <div class="frbox ${f.t === 'sp' ? 'wide' : ''}" id="frbox"><img src="${esc(src)}" alt="" draggable="false" style="${frStyle(f)}"><span class="frhint">${L('Przesuń zdjęcie palcem', 'Двигай фото пальцем', 'Drag the photo')}</span></div>
    <p class="tip">${f.t === 'sp' ? L('Kadr na górze karty gatunku i w okrągłych zdjęciach.', 'Кадр вверху карточки вида и в круглых фото.', 'Frame at the top of the species card and in round photos.') : L('Kadr w kafelkach i okrągłych zdjęciach; w podglądzie widać całe zdjęcie.', 'Кадр в плитках и круглых фото; при открытии видно фото целиком.', 'Frame in tiles and round photos; the viewer shows the whole photo.')}</p>
    <label class="frz"><span>${ic('search', 16)}</span><input type="range" min="1" max="3" step="0.05" value="${f.z}" data-frz="1" aria-label="${L('Powiększenie', 'Увеличение', 'Zoom')}"><b id="frzv">${f.z.toFixed(1)}×</b></label>
    ${f.err ? `<p class="err">${esc(f.err)}</p>` : ''}
    <div class="bl-row" style="gap:8px"><button class="bl-btn" style="flex:1" data-frreset="1">${L('Środek', 'По центру', 'Centre')}</button><button class="bl-btn solid" style="flex:2;background:var(--fab);color:var(--on-fab)" data-frsave="1" ${f.busy ? 'disabled' : ''}>${f.busy ? L('Zapisuję…', 'Сохраняю…', 'Saving…') : L('Zapisz', 'Сохранить', 'Save')}</button></div></div>`; }
  return h;
}
// after every render: frames on all photos, crop button in viewers, round card photo opens
function frApply() {
  const root = document.getElementById('app'); if (!root || st.gate !== 'app') return;
  const m = frMap();
  root.querySelectorAll('img').forEach(im => {
    if (im.closest('.lbimg, .frbox, .repdoc, .qrlab')) return;
    const tg = m.get(im.getAttribute('src')); if (!tg) return;
    const p = frGet(tg); if (p && (p.x !== 50 || p.y !== 50 || p.z !== 1)) im.setAttribute('style', frStyle(p)); else im.removeAttribute('style');
    if (im.closest('.ahero .bl-av')) { const av = im.closest('.bl-av'); av.classList.add('frzoom'); av.dataset.fvt = tg.t; av.dataset.fvid = tg.id; }
  });
  root.querySelectorAll('.lbx').forEach(x => {
    if (x.querySelector('.lbframe')) return; const im = x.querySelector('.lbimg img'); if (!im) return;
    const tg = m.get(im.getAttribute('src')); if (tg) x.insertAdjacentHTML('beforeend', frBtn(tg));
  });
}
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function () { _r(); const a = document.getElementById('app'), h = st.gate === 'app' ? frLayer() : ''; if (a && h) a.insertAdjacentHTML('beforeend', `<div id="frl">${h}</div>`); queueMicrotask(frApply); };
  const _g = go; go = function (o) { if (o && o.scr) { st.frame = null; st.fview = null; } return _g(o); };
});
addEventListener('popstate', e => { if (!st.frame && !st.fview) return; e.stopImmediatePropagation(); if (st.frame) st.frame = null; else st.fview = null; history.pushState({v2: 1, nav: navOf()}, ''); render(); });
const frLive = () => { const f = st.frame, im = document.querySelector('#frbox img'), v = document.getElementById('frzv'); if (!f || !im) return; im.setAttribute('style', frStyle(f)); if (v) v.textContent = f.z.toFixed(1) + '×'; };
async function frSave(f) {
  const r = v => Math.round(v * 10) / 10, pos = {x: r(f.x), y: r(f.y), z: Math.round(f.z * 100) / 100};
  if (f.t === 'sp') { const s = spBy(f.id), info = Object.assign({}, s.info || {}), photo = Object.assign({}, info.photo || {}); photo.pos = pos; info.photo = photo; await putSpecies(s.id, {info}); return; }
  const old = frRow(f) || {}, savedPos = Object.assign({}, old.pos || {}, pos);
  const row = must(await sb.from('photos').update({pos: savedPos}).eq('id', f.id).select().single()), i = D.ph.findIndex(p => p.id === f.id); if (i >= 0) D.ph[i] = row;
}
document.addEventListener('click', async e => {
  const t = e.target, stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  const fb = t.closest('[data-frt]'); if (fb) { stop(); const tg = {t: fb.dataset.frt, id: fb.dataset.frid}; if (frCan(tg)) { st.frame = Object.assign({}, tg, {busy: 0, err: ''}, frGet(tg)); render(); } return; }
  const av = t.closest('.frzoom[data-fvt]'); if (av && !st.frame) { stop(); const tg = {t: av.dataset.fvt, id: av.dataset.fvid}; st.fview = tg; render(); const r = frRow(tg); if (tg.t === 'ph' && r && !urls.get(r.path)) { await ensureUrls([r.path]); render(); } return; }
  if (t.closest('[data-fvclose]')) { stop(); st.fview = null; return render(); }
  const f = st.frame; if (!f) {
    // a tap next to the photo closes the viewer
    const x = t.closest('.lbx'); if (x && !t.closest('img, button, .lbcap')) { const c = x.querySelector('.lbc'); if (c) { stop(); c.click(); } }
    return; }
  if (t.closest('[data-frclose]')) { stop(); st.frame = null; return render(); }
  if (t.closest('[data-frreset]')) { stop(); Object.assign(f, {x: 50, y: 50, z: 1}); return render(); }
  if (t.closest('[data-frsave]')) { stop(); if (f.busy) return; f.busy = 1; f.err = ''; render();
    try { await frSave(f); st.frame = null; toast(L('Kadr zapisany', 'Кадр сохранён', 'Frame saved')); }
    catch (x) { f.busy = 0; f.err = errText(x); }
    return render(); }
}, true);
document.addEventListener('input', e => { if (!st.frame || !e.target.matches || !e.target.matches('[data-frz]')) return; st.frame.z = Math.min(3, Math.max(1, +e.target.value || 1)); frLive(); });
let frDrag = null;
document.addEventListener('pointerdown', e => { const b = st.frame && e.target.closest && e.target.closest('#frbox'); if (!b) return; e.preventDefault(); const q = ptXY(e); frDrag = {x0: q[0], y0: q[1], px: st.frame.x, py: st.frame.y, w: b.offsetWidth, h: b.offsetHeight}; b.setPointerCapture && b.setPointerCapture(e.pointerId); b.classList.add('drag'); });
// the photo follows the finger: shift in % of the part of the (zoomed) photo that does not fit in the frame
document.addEventListener('pointermove', e => { if (!frDrag || !st.frame) return; const f = st.frame, im = document.querySelector('#frbox img');
  const nw = (im && im.naturalWidth) || frDrag.w, nh = (im && im.naturalHeight) || frDrag.h, c = Math.max(frDrag.w / nw, frDrag.h / nh);
  const ox = Math.max(nw * c * f.z - frDrag.w, frDrag.w * 0.15), oy = Math.max(nh * c * f.z - frDrag.h, frDrag.h * 0.15);
  const q = ptXY(e); f.x = Math.min(100, Math.max(0, frDrag.px - (q[0] - frDrag.x0) / ox * 100)); f.y = Math.min(100, Math.max(0, frDrag.py - (q[1] - frDrag.y0) / oy * 100)); frLive(); });
const frEnd = () => { if (!frDrag) return; frDrag = null; const b = document.getElementById('frbox'); if (b) b.classList.remove('drag'); };
document.addEventListener('pointerup', frEnd); document.addEventListener('pointercancel', frEnd);
document.head.insertAdjacentHTML('beforeend', '<style>.sphero{overflow:hidden}.sphimg{position:absolute;inset:0;padding:0;border:0;background:none;cursor:zoom-in;overflow:hidden;border-radius:inherit}.sphimg img{width:100%;height:100%;object-fit:cover;display:block}'
  + '.sphero .phn,.sphero .grpb{z-index:1;pointer-events:none}.frbtn{position:absolute;right:10px;bottom:10px;z-index:2;width:38px;height:38px;border-radius:50%;border:0;display:flex;align-items:center;justify-content:center;background:var(--card);color:var(--ink);box-shadow:var(--shadow-card);cursor:pointer}'
  + '.bl-av.photo,.ph{overflow:hidden}.frzoom{cursor:zoom-in}'
  + '#frl .frview{position:fixed;z-index:65}.frscrim{position:fixed;inset:0;z-index:68;background:var(--scrim)}.frsh{position:fixed!important;left:0;right:0;bottom:0;z-index:69;display:flex;flex-direction:column;gap:12px;max-height:94vh;overflow:auto}'
  + '@media (min-width:700px) and (min-height: 500px){.frsh{left:50%;right:auto;bottom:auto;top:50%;transform:translate(-50%,-50%);width:480px;border-radius:24px}}'
  + '.frbox{position:relative;align-self:center;width:min(100%,320px);aspect-ratio:1;border-radius:18px;overflow:hidden;background:var(--soft);touch-action:none;cursor:grab;user-select:none}.frbox.wide{width:100%;aspect-ratio:16/10}.frbox.drag{cursor:grabbing}.frbox img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}'
  + '.frhint{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);padding:5px 10px;border-radius:999px;background:rgba(0,0,0,.55);color:#fff;font:600 12px/1.2 var(--font-text);pointer-events:none;white-space:nowrap}.frbox.drag .frhint{opacity:0}'
  + '.frz{display:flex;align-items:center;gap:10px;color:var(--muted)}.frz input{flex:1;accent-color:var(--accent)}.frz b{min-width:38px;text-align:right;font:700 13px/1 var(--font-text);color:var(--ink)}'
  // viewer without black backing
  + '.lbx{background:rgba(10,16,13,.5);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);align-items:center}'
  + '.lbimg{aspect-ratio:auto;width:100%;background:none;border-radius:0}.lbimg img{width:auto;height:auto;max-width:100%;max-height:74vh;border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.35)}'
  + '.lbcap{align-self:stretch;padding:8px 12px;border-radius:12px;background:rgba(0,0,0,.45);text-shadow:0 1px 2px rgba(0,0,0,.4)}.lbcap:not(:has(b:not(:empty))){display:none}'
  + '.lbframe{position:absolute;top:14px;left:14px;background:rgba(255,255,255,.16)!important;color:#fff!important}</style>');


function cardPhotoActions(p) {
  if (!p || st.scr !== 'card' || p.owner_type !== 'bird' || p.owner_id !== st.ani || !canWrite()) return '';
  const remove = (isAdmin() || p.created_by === me) ? `<button class="bl-btn danger" data-phdelete="${esc(p.id)}">${L('Usuń zdjęcie', 'Удалить фото', 'Delete photo')}</button>` : '';
  return `<div class="photo-actions"><button class="bl-btn solid" data-phcover="${esc(p.id)}">${L('Ustaw jako okładkę', 'Сделать обложкой', 'Set as cover')}</button>${remove}</div>`;
}
const _lightboxPhotoActions = lightbox;
lightbox = function (kind, id) {
  const h = _lightboxPhotoActions(kind, id), x = photosFor(kind, id)[st.ph];
  return kind === 'an' && x && x.p ? h.replace('</div></div>', '</div>' + cardPhotoActions(x.p) + '</div>') : h;
};
const _frLayerPhotoActions = frLayer;
frLayer = function () {
  const h = _frLayerPhotoActions(), p = st.fview && st.fview.t === 'ph' && frRow(st.fview);
  return p && !st.frame ? h.replace('</div></div>', '</div>' + cardPhotoActions(p) + '</div>') : h;
};
let photoActionBusy = false;
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-phcover], [data-phdelete]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (photoActionBusy || !canWrite()) return;
  const id = b.dataset.phcover || b.dataset.phdelete, p = D.ph.find(x => x.id === id);
  if (!p || st.scr !== 'card' || p.owner_type !== 'bird' || p.owner_id !== st.ani) return;
  if (b.dataset.phdelete && !(isAdmin() || p.created_by === me)) return;
  if (b.dataset.phdelete && !await askConfirm(L('Usunąć zdjęcie?', 'Удалить фотографию?', 'Delete photo?'), L('Zdjęcie zniknie z karty zwierzęcia.', 'Фотография исчезнет из карточки животного.', 'The photo will be removed from the animal card.'), L('Usuń', 'Удалить', 'Delete'), true)) return;
  photoActionBusy = true;
  try {
    if (b.dataset.phcover) {
      const row = must(await sb.from('photos').update({pos: Object.assign({}, p.pos || {}, {coverAt: Date.now()})}).eq('id', id).select().single());
      const i = D.ph.findIndex(x => x.id === id); if (i >= 0) D.ph[i] = row;
      toast(L('Ustawiono okładkę', 'Обложка выбрана', 'Cover selected'));
    } else {
      const deleted = must(await sb.from('photos').delete().eq('id', id).select());
      if (!deleted.length) throw new Error(L('Brak uprawnień lub zdjęcie zostało usunięte', 'Нет доступа или фотография уже удалена', 'No permission or photo already deleted'));
      D.ph = D.ph.filter(x => x.id !== id); st.ph = -1; st.fview = null;
      toast(L('Usunięto zdjęcie', 'Фото удалено', 'Photo deleted'));
    }
  } catch (x) { toast(errText(x)); }
  photoActionBusy = false; render();
}, true);
