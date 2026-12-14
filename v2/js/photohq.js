// photohq.js — «Document / X-ray» photos with less compression. Next to every «Add photo» button (photo section of a card and
// the photo button of a record form) there is a second button; photos chosen with it are kept up to 3200 px at JPEG quality
// 0.95 (ordinary photos: 1600 px, 0.85), so text and fine detail stay readable when zoomed. If a file would pass the
// storage limit (10 MB), it is saved again a bit smaller. The photo is marked hq in memory only (no database change).
const HQ_MAX = 3200, HQ_Q = 0.95, HQ_LIMIT = 9.5 * 1024 * 1024;
const hqTxt = () => L('Dokument / RTG', 'Документ / рентген', 'Document / X-ray');
const hqTip = () => L('Mniejsza kompresja — do dokumentów i zdjęć RTG', 'Меньше сжатия — для документов и рентгенов', 'Less compression — for documents and X-rays');
const HQ_IC = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>';
function hqShrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(); img.onload = () => {
      const enc = (max, q) => { const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(b => { if (!b) return rej(new Error('img')); if (b.size > HQ_LIMIT && max > 1600) return enc(Math.round(max * 0.8), Math.max(0.85, q - 0.03)); URL.revokeObjectURL(img.src); res({b, w: c.width, h: c.height}); }, 'image/jpeg', q); };
      enc(HQ_MAX, HQ_Q);
    }; img.onerror = rej; img.src = URL.createObjectURL(file);
  });
}
addEventListener('DOMContentLoaded', () => {
  const _up = uploadPhoto;
  uploadPhoto = async function (file, ownerType, ownerId) {
    if (!file || !file._hq) return _up.apply(this, arguments);
    const full = await hqShrink(file), th = await shrink(file, 360), path = `${me}/${uuid()}.jpg`;
    must(await sb.storage.from(BUCKET).upload(path, full.b, {contentType: 'image/jpeg', upsert: false}));
    must(await sb.storage.from(BUCKET).upload(thumbOf(path), th.b, {contentType: 'image/jpeg', upsert: false}));
    const row = must(await sb.from('photos').insert({id: uuid(), owner_type: ownerType, owner_id: ownerId, path, width: full.w, height: full.h, created_by: me}).select().single());
    D.ph.push(row); return row;
  };
  const _r = render; render = function (...a) { const out = _r.apply(this, a); hqDecorate(); return out; };
});
// a second button after every photo button
function hqDecorate() {
  const app = document.getElementById('app'); if (!app) return;
  app.querySelectorAll('label.secadd > input[data-upload]:not([data-hq])').forEach(inp => {
    const lb = inp.parentElement; if (lb.nextElementSibling && lb.nextElementSibling.classList.contains('hqadd')) return;
    lb.insertAdjacentHTML('afterend', `<label class="secadd hqadd" title="${hqTip()}">${HQ_IC}${hqTxt()}<input type="file" accept="image/*" multiple hidden data-upload="${esc(inp.dataset.upload)}" data-hq="1"></label>`);
    if (!lb.parentElement.classList.contains('hqwrap')) { const w = document.createElement('span'); w.className = 'hqwrap'; lb.before(w); w.append(lb, lb.nextElementSibling); }
  });
  app.querySelectorAll('label.bl-btn > input[data-fphoto]:not([data-hq])').forEach(inp => {
    const lb = inp.parentElement; if (lb.nextElementSibling && lb.nextElementSibling.classList.contains('hqform')) return;
    const n = ((st.add && st.add.files) || []).filter(f => f._hq).length;
    lb.insertAdjacentHTML('afterend', `<label class="bl-btn hqform" style="flex:1" title="${hqTip()}">${HQ_IC}${hqTxt()}${n ? `: ${n}` : ''}<input type="file" accept="image/*" multiple hidden data-fphoto="1" data-hq="1"></label>`);
  });
}
// mark the chosen files before the usual upload code reads them; in a form keep both kinds together
addEventListener('change', e => {
  const t = e.target; if (!t.matches || !t.matches('input[type=file]')) return;
  const hq = !!t.dataset.hq, files = [...(t.files || [])]; if (hq) files.forEach(f => { f._hq = 1; });
  if (t.dataset.fphoto && st.add) {
    e.stopImmediatePropagation(); if (!files.length) return;
    const keep = (st.add.files || []).filter(f => !!f._hq !== hq); st.add.files = keep.concat(files); render();
  }
}, true);
document.head.insertAdjacentHTML('beforeend', `<style>
.hqwrap{display:inline-flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.hqadd svg,.hqform svg{flex:none}
.bl-row:has(> .hqform){flex-wrap:wrap}.bl-row > .hqform{flex:1 1 100%!important;white-space:nowrap}
</style>`);
