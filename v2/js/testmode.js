// testmode.js — the test department (owner's request, 22.12.2026; migration 20261222_test_department.sql). Loads after demo.js, before main.js.
// An account is either in the normal or in the test mode (profiles.test_mode). Only an administrator switches it: in the account's
// settings («Użytkownicy») or, for their own account, in «Więcej» → «Konto». In the test mode the database shows and changes only the
// department 'test'; species can only be read; the change log, feedback, e-mail reports, accounts and site settings are closed.
// This file is only the interface of it: the bar on top, the switches, the hidden buttons. The protection itself is in the database.
BirdLog.icons.test = BirdLog.icons.test || BirdLog.icons.flask;
const tmReady = () => !!myProfile && 'test_mode' in myProfile; // false until the migration is applied
const tmSwitch = (on, attr, sub, busy) => `<button class="tgl2 tmsw ${on ? 'on' : ''}" ${attr} role="checkbox" aria-checked="${!!on}" ${busy ? 'disabled' : ''}><span class="box">${on ? ic('check', 14, 3) : ''}</span><span><b>${L('Tryb testowy', 'Тестовый режим', 'Test mode')}</b><small>${sub}</small></span></button>`;

// the account's settings
const _userSheetTm = userSheet;
userSheet = function () {
  const h = _userSheetTm.apply(this, arguments), u = st.uform; if (!u || !tmReady()) return h;
  const i = h.indexOf('data-uvisible="1"'), b = i < 0 ? -1 : h.lastIndexOf('<button', i); if (b < 0) return h;
  return h.slice(0, b) + tmSwitch(u.test, 'data-utest="1"', L('widzi tylko dział testowy, bez prawdziwych danych', 'видит только тестовый отдел, без настоящих данных', 'sees only the test department, no real data'), u.busy) + h.slice(b);
};
const _usersScreenTm = usersScreen;
usersScreen = function () {
  const h = _usersScreenTm.apply(this, arguments);
  return h.replace(/(data-uform="([^"]+)">[\s\S]*?<small>)/g, (m, all, id) => D.prof.get(id)?.test_mode ? all + `<span class="tmtag">${L('tryb testowy', 'тестовый режим', 'test mode')}</span> · ` : all);
};

// «Więcej»: the switch of my own account and «fill in again»
const _moreScreenTm = moreScreen;
moreScreen = function () {
  let h = _moreScreenTm.apply(this, arguments); if (!isAdmin() || !tmReady()) return h;
  const i = h.indexOf('<div class="acct">'), j = i < 0 ? -1 : h.indexOf('</div>', i); if (j < 0) return h;
  return h.slice(0, j + 6) + `<div class="tmbox">${tmSwitch(inTest(), 'data-tmself="1"', inTest() ? L('wyłącz, aby wrócić do prawdziwych danych', 'выключи, чтобы вернуться к настоящим данным', 'turn off to return to the real data') : L('dział z przykładami, oddzielony od prawdziwych danych', 'отдел с примерами, отдельно от настоящих данных', 'a department with examples, apart from the real data'), st.tmBusy)}</div>`
    + (inTest() ? `<button class="mrow" data-tmfill="1" ${st.tmBusy ? 'disabled' : ''}><span class="mic2">${ic('sync', 20)}</span><span class="mt"><b>${L('Wypełnij dział od nowa', 'Заполнить отдел заново', 'Fill the department again')}</b><small>${L('usuwa wszystko z działu testowego i wstawia przykłady z dzisiejszymi datami', 'удаляет всё из тестового отдела и ставит примеры с сегодняшними датами', 'deletes everything in the test department and adds examples with today’s dates')}</small></span></button>` : '') + h.slice(j + 6);
};
async function tmSelf() {
  if (st.tmBusy || !isAdmin()) return;
  st.tmBusy = 1; render();
  try {
    await callAdmin({action: 'update', id: me, test_mode: !inTest()});
    sessionStorage.setItem('departments-return', me); st.gate = 'loading'; render(); location.reload();
  } catch (x) { st.tmBusy = 0; toast(L('Nie udało się przełączyć', 'Не удалось переключить', 'Could not switch')); render(); }
}
async function tmFill() {
  if (st.tmBusy || !inTest() || !canWrite()) return;
  st.tmBusy = 1; render();
  try { await demoFill(); toast(L('Dział testowy wypełniony', 'Тестовый отдел заполнен', 'The test department is filled')); }
  catch (x) { console.warn('demo', x && x.code, x && x.message); toast(L('Nie udało się wypełnić działu', 'Не удалось заполнить отдел', 'Could not fill the department')); }
  try { await loadAll(); } catch (x) {}
  st.tmBusy = 0; render();
}
document.addEventListener('click', async e => {
  const b = e.target.closest && e.target.closest('[data-utest],[data-tmself],[data-tmfill]'); if (!b) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (b.dataset.utest) { if (st.uform && !st.uform.busy) { st.uform.test = !st.uform.test; render(); } return; }
  if (b.dataset.tmself) return tmSelf();
  if (await askConfirm(L('Wypełnić dział testowy od nowa?', 'Заполнить тестовый отдел заново?', 'Fill the test department again?'), L('Wszystko, co w nim jest, zostanie usunięte. Prawdziwe działy się nie zmienią.', 'Всё, что в нём есть, будет удалено. Настоящие отделы не изменятся.', 'Everything in it will be deleted. The real departments will not change.'), L('Wypełnij', 'Заполнить', 'Fill'))) tmFill();
}, true);
// saving my own account's mode from «Użytkownicy»: the data of the other mode must be loaded from scratch
const _saveUserTm = saveUser;
saveUser = async function () {
  const u = st.uform, own = u && u.id === me && !!u.test !== inTest();
  await _saveUserTm.apply(this, arguments);
  if (own && !st.uform) { st.gate = 'loading'; render(); location.reload(); }
};

// screens closed in the test mode, also when opened by a link or the «back» button
const TM_CLOSED = ['clog', 'users', 'reports', 'feedback'];
addEventListener('DOMContentLoaded', () => {
  const draw = render;
  render = function () {
    const on = st.gate === 'app' && inTest();
    document.documentElement.classList.toggle('testmode', on);
    if (on && TM_CLOSED.includes(st.scr)) st.scr = 'more';
    if (on && st.ed && st.ed.k === 'sp') st.ed = null;
    draw();
    let bar = document.getElementById('tmbar');
    if (on && !bar) { bar = document.createElement('div'); bar.id = 'tmbar'; bar.setAttribute('role', 'status'); document.body.append(bar); }
    if (bar) { bar.hidden = !on; bar.textContent = L('DZIAŁ TESTOWY · dane są zmyślone', 'ТЕСТОВЫЙ ОТДЕЛ · данные вымышленные', 'TEST DEPARTMENT · made-up data'); }
    // an empty test department fills itself on the first visit
    if (on && !render.loading && !st.tmBusy && !st.tmTried && canWrite() && D.sp.size && !D.pl.length && !D.an.length && !D.rec.length) { st.tmTried = 1; setTimeout(tmFill, 0); }
  };
  render();
});

// the change log is empty in the test mode, so the freshness check looks at the records and cards instead
const _syncSigTm = syncSig;
syncSig = async function () {
  const s = await _syncSigTm.apply(this, arguments); if (!inTest()) return s;
  const last = await Promise.all(['records', 'collection', 'enclosures'].map(t => sb.from(t).select('id, updated_at', {count: 'exact'}).order('updated_at', {ascending: false}).limit(1)));
  return s + '|' + last.map(x => x.error ? '' : [x.count ?? '', x.data?.[0]?.updated_at || ''].join(':')).join('|');
};

document.head.insertAdjacentHTML('beforeend', `<style>
#tmbar{position:fixed;z-index:60;left:0;right:0;top:0;height:calc(22px + env(safe-area-inset-top));padding-top:env(safe-area-inset-top);display:flex;align-items:center;justify-content:center;background:#e0a02e;color:#1d1503;font:700 11.5px/1 var(--font-text);letter-spacing:.04em;pointer-events:none}
#tmbar[hidden]{display:none}
html.testmode #app{top:calc(22px + env(safe-area-inset-top))}
html.testmode .hd{padding-top:12px}
.tmbox{padding:4px 12px 8px}.tmtag{color:#b06f00;font-weight:700}
html.testmode :is([data-edform="sp"],[data-addnew="species"],[data-scr="clog"],[data-scr="users"],[data-scr="reports"],[data-scr="feedback"],[data-msheet="look"],[data-frt="sp"],[data-ntp-open],label:has(>[data-upload^="species:"]),.scr-scard [data-phcover],.scr-scard [data-phdelete]){display:none!important}
</style>`);
