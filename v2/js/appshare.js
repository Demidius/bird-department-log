// appshare.js — «Więcej»: a share button in the header (before «refresh»). On a phone it opens the system share sheet with the
// link to the app; where there is none (computer) it copies the link. For sending the app to a new person.
const APP_URL = 'https://demidius.github.io/bird-department-log/v2/';
const shareBtn = () => { const lab = L('Udostępnij aplikację', 'Поделиться приложением', 'Share the app'); return `<button class="appshare" data-appshare="1" aria-label="${lab}" title="${lab}">${ic('share', 18, 2.2)}</button>`; };
async function appShare() {
  const text = L('Dziennik działu w ZooJournal — zaloguj się kontem od administratora.', 'Журнал отдела в ZooJournal — входи аккаунтом от администратора.', 'The department journal in ZooJournal — sign in with the account from the administrator.');
  if (navigator.share) { try { await navigator.share({title: APP_NAME, text, url: APP_URL}); return; } catch (x) { if (x && x.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(APP_URL); toast(L('Link do aplikacji skopiowany', 'Ссылка на приложение скопирована', 'App link copied')); }
  catch (x) { toast(APP_URL); }
}
document.addEventListener('click', e => { if (!e.target.closest('[data-appshare]')) return; e.preventDefault(); appShare(); });
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function (...a) { const out = _r.apply(this, a); if (st.scr === 'more') document.querySelectorAll('.hd > .sync').forEach(s => s.insertAdjacentHTML('beforebegin', shareBtn())); return out; };
});
document.head.insertAdjacentHTML('beforeend', '<style>.hd .appshare{margin-left:auto;flex:none;width:36px;height:36px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--card);box-shadow:var(--shadow-card);color:var(--muted)}.hd .appshare + .sync{margin-left:0}</style>');
