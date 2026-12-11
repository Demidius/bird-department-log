// qrcopy.js — «Kopiuj link» in the card QR sheet (qrcard.js): copies the same address as the QR code (opens the card after signing in).
// The print-list button shares the row with it.
// «Copy link» — the same address as in the QR code (opens this card after signing in). Clipboard API first, then a hidden textarea.
async function qrCopy(a) {
  const url = qrUrl(a), ok = () => toast(L('Link skopiowany', 'Ссылка скопирована', 'Link copied'));
  try { await navigator.clipboard.writeText(url); return ok(); } catch (x) {}
  try { const t = document.createElement('textarea'); t.value = url; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(t); t.select(); const r = document.execCommand('copy'); t.remove(); if (r) return ok(); } catch (x) {}
  toast(url);
}
BirdLog.icons.link = BirdLog.icons.link || '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>';
const _animalCardQc = animalCard;
animalCard = function () {
  const h = _animalCardQc(), a = anById(st.ani); if (!a || st.qr !== a.id || st.qrpo) return h;
  const i = h.indexOf('<button class="bl-btn wide qrtolist"'); if (i < 0) return h;
  const j = h.indexOf('</button>', i) + 9, inList = QRL.some(x => x.id === a.id);
  const row = `<div class="qrbtns qrrow2"><button class="bl-btn" data-qrcopy="1">${ic('link', 17)}${L('Kopiuj link', 'Копировать ссылку', 'Copy link')}</button><button class="bl-btn qrtolist" data-qradd="${esc(a.id)}">${ic('list', 17)}${inList ? L('Na liście do druku', 'В списке для печати', 'In the print list') : L('Do listy druku', 'В список печати', 'To print list')}</button></div>`;
  return h.slice(0, i) + row + h.slice(j);
};
document.addEventListener('click', e => {
  if (!e.target.closest('[data-qrcopy]')) return; e.preventDefault(); e.stopImmediatePropagation();
  const a = anById(st.qr); if (a) qrCopy(a);
}, true);
document.head.insertAdjacentHTML('beforeend', '<style>.qrrow2{margin-top:8px}.qrrow2 .qrtolist{margin:0}</style>');
