// Owner's rule (17.12.2026): elements that belong to one task sit together in one frame (section.arrcard).
// Every form in a sheet is grouped here right after it is drawn, so each form module keeps building plain fields:
//   • the fields describing one thing go into one frame; a new frame starts at the fields in FR_BREAK —
//     e.g. a prescription: Lek · Dawka · Podanie | Jak często … Ile dni | Powód; an animal card (owner, 20.12.2026): Gatunek … Stan | Typ karty … Płeć |
//     Miejsce · Nazwa · Znak / obrączka | Nr ZIMS · Nr KW | Przybył · Pochodzenie | Chip · Wiek | Rodzice | Notatka;
//   • a section heading (.sec, .sub2) opens a frame for itself and the fields after it;
//   • a switch row (.tgl2), the route of a transfer, «Opis» and the date / photo row stand in frames of their own;
//   • a hint or a warning joins the frame before it;
//   • a field marked .fr-new starts a new frame (e.g. «Kto wykona» in «Zaplanuj»), so a form can break where FR_BREAK can't name the key.
// Forms that draw their own frames (.arrive) or carry data-noframe are left alone; «Ważenie» draws its measurements frame itself.
// records: freq, reason; regular procedure: pm («Kiedy»); animal card: grp, arrived, encl, parents; species: group, incub_days; place: area
const FR_BREAK = new Set(['freq', 'reason', 'pm', 'grp', 'arrived', 'encl', 'parents', 'zims', 'group', 'incub_days', 'area']);
const frKey = e => {
  const l = e.querySelector('[data-lock]'); if (l) return l.dataset.lock;
  // «Zaplanuj»: «Jak często» (Raz / W okresie / Regularnie) opens the schedule frame, like «Kiedy»; its «Jak» (data-fv=pm) stays inside it
  if (e.querySelector('[data-tkof]')) return 'pm';
  if (e.querySelector('[data-fv=pm]') && e.parentElement && e.parentElement.querySelector('[data-tkof]')) return 'pm-how';
  const k = e.querySelector('[data-fv],[data-in],[data-ein]'); return k ? String(k.dataset.fv || k.dataset.in || k.dataset.ein).replace(/^(fv|e|v)\./, '') : '';
};
function frKind(e) {
  if (e.matches('.arrcard, section, .ntc, .bl-whochip, .msub, h3, h4, .err, script, style, input[type=hidden]')) return 'skip';
  if (e.matches('.sec, .sub2')) return 'head';
  if (e.matches('.fdplan')) return 'alone'; // a block with its own heading (default food of a feeding procedure)
  if (e.matches('.tip:last-child')) return 'skip'; // the «AI» lock legend under an edit form
  if (e.matches('.tip, .warnbox, .hint')) return 'tail';
  if (e.matches('.tgl2, .bl-row, .route') || (e.querySelector('textarea') && ['note', 'notes'].includes(frKey(e)))) return 'alone';
  return 'data';
}
function frameForm(fb) {
  const kids = [...fb.children];
  if (!kids.some(e => frKind(e) !== 'skip')) return;
  const act = document.activeElement, sel = act && typeof act.selectionStart === 'number' ? [act.selectionStart, act.selectionEnd] : null;
  let cur = null, curKind = null;
  const wrap = (e, cls, kind) => { cur = document.createElement('section'); cur.className = 'arrcard' + (cls ? ' ' + cls : ''); e.before(cur); cur.append(e); curKind = kind; };
  for (const e of kids) {
    const k = frKind(e);
    if (k === 'skip') { cur = null; continue; }
    if (k === 'head') { wrap(e, 'sec', 'sec'); continue; }
    if (k === 'tail' && cur) { cur.append(e); continue; }
    if (k === 'alone' || k === 'tail') { wrap(e, e.matches('.tgl2') ? 'tg' : '', 'alone'); continue; }
    if (cur && (curKind === 'sec' || (curKind === 'data' && !FR_BREAK.has(frKey(e)) && !e.matches('.fr-new')))) { cur.append(e); continue; }
    wrap(e, '', 'data');
  }
  if (act && act !== document.activeElement && document.contains(act)) {
    act.focus({preventScroll: true});
    if (sel) try { act.setSelectionRange(sel[0], sel[1]); } catch (_) {}
  }
}
// a frame holding several fields: every field on a darker panel of its own (.multi); a single field stays plain
const frFields = s => [...s.children].filter(e => !e.matches('.sec, .sub2, .tip, .warnbox, .hint, .err'));
function frameAll() {
  document.querySelectorAll('.bl-sheet .formbody:not(.arrive):not([data-noframe])').forEach(fb => {
    if ([...fb.children].some(e => frKind(e) !== 'skip')) frameForm(fb);
  });
  document.querySelectorAll('.bl-sheet .formbody section.arrcard:not(.tg)').forEach(s => {
    const m = frFields(s).length > 1 || !!s.querySelector(':scope > .fdplan');
    if (s.classList.contains('multi') !== m) s.classList.toggle('multi', m);
  });
}
new MutationObserver(frameAll).observe(document.documentElement, {childList: true, subtree: true});
// The form is framed only after render() has put the scroll back: the plain form is shorter, so a sheet scrolled near its end
// was clamped and jumped up on every tap (e.g. choosing a parent at the bottom of «Edycja karty zwierzęcia»). Frame right after
// drawing and put the scroll back again (owner, 20.12.2026).
// (render() is declared in main.js, loaded later: wrap it once the page is ready)
addEventListener('DOMContentLoaded', () => {
  const _renderFr = render;
  render = function () {
    const root = document.getElementById('app'), sel = '.scroll,.shbody', want = root ? [...root.querySelectorAll(sel)].map(x => x.scrollTop) : [];
    const out = _renderFr.apply(this, arguments);
    if (root) { frameAll(); [...root.querySelectorAll(sel)].forEach((x, i) => { if (want[i] != null && x.scrollTop !== want[i]) x.scrollTop = want[i]; }); }
    return out;
  };
});
