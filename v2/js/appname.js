// appname.js — the app is called «ZooJournal» (manifests, page titles, e-mail reports). The old name «Dziennik działu ptaków /
// Журнал отдела птиц / Bird department log» still sits in strings of views.js (login, «More» footer), ux.js (loading),
// report.js (PDF footer) and notify.js (in-app notice); here it is replaced where those are shown.
const APP_NAME = 'ZooJournal';
const APP_OLD = /Dziennik działu ptaków|Журнал отдела птиц|Bird department log/g;
const appName = s => typeof s === 'string' ? s.replace(APP_OLD, APP_NAME) : s;
const _loginScreenApp = loginScreen;
loginScreen = function (...a) { return appName(_loginScreenApp.apply(this, a)); };
const _moreScreenApp = moreScreen;
moreScreen = function (...a) { return appName(_moreScreenApp.apply(this, a)); };
const _ntfShowApp = ntfShow;
ntfShow = function (...a) { const r = _ntfShowApp.apply(this, a), em = document.querySelector('.ntpush em'); if (em) em.textContent = appName(em.textContent); return r; };
addEventListener('DOMContentLoaded', () => {
  const _r = render; render = function (...a) { if (st.rep && typeof st.rep.html === 'string') st.rep.html = appName(st.rep.html); return _r.apply(this, a); };
});
