// «Co zapisać?» (owner's design, 18.12.2026): a search field on top; the favourites as a list under it, then «Ostatnio» (the last 3 kinds for these animals); then the four categories —
// a category opens its own buttons (f.kwcat). Typing in the search shows every matching button instead. Every button has a star
// that adds it to the favourites (kept on this device, per user: localStorage «zoo-kfav-<user>»).
// The full list for the search lives in a <template> (not in the page until something is typed), so every button is in the page once.
// The list itself is still built by stepWhat() and the modules that add their buttons to it (plans.js, temp.js, place.js, ux2.js);
// this module only rearranges the finished HTML, so every button keeps its own data-* and its own click handler.
const KW_KEY = () => 'zoo-kfav-' + (typeof me !== 'undefined' ? me : '');
const kwFavs = () => { try { const v = JSON.parse(store.get(KW_KEY()) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
const kwSave = a => store.set(KW_KEY(), JSON.stringify(a));
const kwId = b => { if (b.dataset.kind) return 'k:' + b.dataset.kind; const a = [...b.attributes].find(x => x.name.startsWith('data-')); return a ? a.name + '=' + a.value : ''; };
const kwNorm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ł/g, 'l').trim();
// words people search with that are not in a button's name (normalised: no diacritics, lower case)
const KW_SYN = {
  'k:weigh': 'waga masa wazyc zwazyc gramy kg', 'k:injury': 'rana kontuzja choroba objawy kulawizna krew', 'k:tstart': 'lek leczenie antybiotyk recepta kuracja zlecenie',
  'k:tdose': 'lek dawka podac zastrzyk tabletka krople iniekcja', 'k:proc': 'pazury dziob lotki obcinanie przyciecie badanie probka szczepienie odrobaczanie kapiel pielegnacja',
  'k:stool': 'kal kupa odchody stolec wyproznienie', 'k:obs': 'notatka zachowanie uwagi', 'k:watch': 'obserwacja kwarantanna monitorowanie', 'k:score': 'ocena skala punkty',
  'k:mate': 'krycie kopulacja gody para', 'k:lay': 'jajko jaja zniesienie skladanie', 'k:incub': 'wysiadywanie inkubacja gniazdo', 'k:hatch': 'wyklucie piskle piskleta mlode',
  'k:fledge': 'gniazdo wylot opierzenie', 'k:birth': 'porod mlode narodziny', 'k:expo': 'przeniesienie przeprowadzka zmiana woliery transport', 'k:diet': 'dieta jedzenie pokarm zmiana karmy',
  'k:fed': 'karmienie jedzenie pokarm karma posilek', 'k:feed': 'dokarmianie dodatkowe karmienie', 'k:env': 'sprzatanie woliera klatka temperatura srodowisko', 'k:enr': 'zabawka trening wzbogacenie zajecie',
  'k:leave': 'smierc padniecie eutanazja wyjscie archiwum', 'data-plg=health': 'plan zaplanuj zadanie probka badanie kal krew laboratorium', 'data-plg=obs': 'plan zaplanuj zadanie',
  'data-plg=breed': 'plan zaplanuj zadanie', 'data-plg=keep': 'plan zaplanuj zadanie karmienie',
};
const KW_IC = {health: 'plus', obs: 'eye', breed: 'egg', keep: 'home'};

const _stepWhatKW = stepWhat;
stepWhat = function () {
  const h = _stepWhatKW(), f = F(); if (!f) return h;
  const box = document.createElement('div'); box.innerHTML = h;
  const groups = [...box.querySelectorAll(':scope > div[class^="g-"], :scope > div[class*=" g-"]')].filter(g => g.querySelector('.tgrid'));
  if (!groups.length) return h;
  const favs = kwFavs(), all = [];
  for (const g of groups) {
    const id = (g.className.match(/\bg-(\w+)/) || [])[1], head = g.querySelector('.bl-grouphead');
    const btns = [...g.querySelectorAll('.tgrid > button')];
    for (const b of btns) {
      const k = kwId(b); b.dataset.kwid = k; b.dataset.kwg = id;
      const on = favs.includes(k);
      b.insertAdjacentHTML('beforeend', `<span class="kwstar${on ? ' on' : ''}" role="button" tabindex="0" data-kwstar="${esc(k)}" aria-pressed="${on}" aria-label="${L('Ulubione', 'Избранное', 'Favourite')}">${KW_STAR(on)}</span>`);
      all.push({b, g: id, name: (b.querySelector('span:not(.bl-badge):not(.kwstar)') || b).textContent.trim()});
    }
    g.dataset.kwname = head ? head.textContent.trim() : id;
  }
  const lead = [...box.children].filter(e => !groups.includes(e)).map(e => e.outerHTML).join('');
  const cat = f.kwcat && groups.find(g => g.classList.contains('g-' + f.kwcat)) ? f.kwcat : '';
  const fav = favs.map(k => all.find(x => x.b.dataset.kwid === k)).filter(Boolean);
  // «Ostatnio»: the last 3 kinds recorded for these animals (not already among the favourites)
  const names = new Set(tgt().map(a => key(a.name))), seen = new Set(favs), recent = [];
  if (names.size) for (const r of D.rec.filter(r => names.has(key(r.bird))).sort((a, b) => b.at - a.at)) {
    const k = 'k:' + r.k; if (seen.has(k)) continue; seen.add(k);
    const x = all.find(y => y.b.dataset.kwid === k); if (x) recent.push(x); if (recent.length >= 3) break;
  }
  const row = x => { const c = x.b.cloneNode(true); c.classList.add('kwrow'); c.classList.remove('tbtn'); return `<div class="g-${x.g} kwrw">${c.outerHTML}</div>`; };
  const tile = g => { const id = (g.className.match(/\bg-(\w+)/) || [])[1];
    return `<button type="button" class="kwcat g-${id}" data-kwcat="${id}"><span class="bl-badge">${(g.querySelector('.bl-grouphead svg') || {}).outerHTML || ic(KW_IC[id] || 'list', 22)}</span><b>${esc(g.dataset.kwname)}</b></button>`; };
  const open = cat ? groups.find(g => g.classList.contains('g-' + cat)) : null;
  return `${lead}
  <label class="kwsearch">${ic('search', 18)}<input class="inp" type="search" data-kwq="1" value="${esc(f.kwq || '')}" placeholder="${L('Szukaj, np. waga, lek, jajo…', 'Поиск, например вес, лекарство, яйцо…', 'Search, e.g. weight, drug, egg…')}" autocomplete="off" aria-label="${L('Szukaj', 'Поиск', 'Search')}"></label>
  <template class="kwall">${all.map(x => `<div class="g-${x.g} kwrw" data-kwn="${esc(kwNorm(x.name + ' ' + groups.find(g => g.classList.contains('g-' + x.g)).dataset.kwname) + ' ' + (KW_SYN[x.b.dataset.kwid] || ''))}">${x.b.outerHTML}</div>`).join('')}</template>
  <div class="kwres" hidden></div><p class="kwnone" hidden>${L('Nic nie znaleziono', 'Ничего не найдено', 'Nothing found')}</p>
  <div class="kwmain">
  ${fav.length ? `<div class="kwfav"><div class="kwh">${KW_STAR(true)}${L('Ulubione', 'Избранное', 'Favourites')}</div>${fav.map(row).join('')}</div>` : ''}
  ${recent.length ? `<div class="kwfav kwrecent"><div class="kwh">${ic('clock', 14)}${L('Ostatnio', 'Недавно', 'Recent')}</div>${recent.map(row).join('')}</div>` : ''}
  ${open ? `<div class="kwopen g-${cat}"><button type="button" class="kwback" data-kwcat="">${ic('back', 18)}<span>${esc(open.dataset.kwname)}</span></button><div class="tgrid">${[...open.querySelectorAll('.tgrid > button')].map(b => b.outerHTML).join('')}</div></div>`
    : `${fav.length ? '' : `<p class="kwtip">${KW_STAR(false)}${L('Dotknij gwiazdki, aby dodać do ulubionych', 'Нажми звёздочку, чтобы добавить в избранное', 'Tap a star to add to favourites')}</p>`}<div class="kwcats">${groups.map(tile).join('')}</div>`}
  </div>`;
};
const KW_STAR = on => `<svg width="18" height="18" viewBox="0 0 24 24" fill="${on ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/></svg>`;

// the search filters in place (no redraw, so typing keeps the keyboard)
function kwFilter(inp) {
  const sh = inp.closest('.shbody') || document, q = kwNorm(inp.value), res = sh.querySelector('.kwres'), main = sh.querySelector('.kwmain'), all = sh.querySelector('template.kwall'), none = sh.querySelector('.kwnone');
  const f = F(); if (f) f.kwq = inp.value;
  if (!res || !main || !all) return;
  const hits = q ? [...all.content.children].filter(r => q.split(/\s+/).every(w => r.dataset.kwn.includes(w))) : [];
  res.replaceChildren(...hits.map(r => r.cloneNode(true)));
  res.hidden = !q; main.hidden = !!q; if (none) none.hidden = !q || hits.length > 0;
}
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.kwq) kwFilter(e.target); });
// after a redraw: keep the typed query applied
new MutationObserver(() => { const i = document.querySelector('.bl-sheet input[data-kwq]'); if (i && i.value && !i.dataset.kwApplied) { i.dataset.kwApplied = '1'; kwFilter(i); } }).observe(document.documentElement, {childList: true, subtree: true});
// stars and categories are handled before the buttons' own handlers
window.addEventListener('click', e => {
  const s = e.target.closest && e.target.closest('[data-kwstar]');
  if (s) { e.preventDefault(); e.stopImmediatePropagation(); const k = s.dataset.kwstar, a = kwFavs(), i = a.indexOf(k); i < 0 ? a.push(k) : a.splice(i, 1); kwSave(a); render(); return; }
  const c = e.target.closest && e.target.closest('[data-kwcat]');
  if (c) { const f = F(); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); f.kwcat = c.dataset.kwcat || ''; render(); const sh = document.querySelector('.bl-sheet .shbody'); if (sh) sh.scrollTop = 0; }
}, true);
