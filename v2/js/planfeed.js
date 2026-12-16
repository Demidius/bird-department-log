// planfeed.js — v2: «Karmienie» (feeding) as a regular procedure (plans.js), e.g. snakes fed once every few weeks (loads after anprint.js, before main.js).
// New choice in «What» of a regular procedure (index 3 — the stored 0–2 stay). Marking an animal done opens the feeding page (fedform.js) → record 'fed'
// (type 'obs', f.k 'fed', f.plan / f.occ / f.batch like other entries), so it shows in the animal card and as one row per task in the journals.
KINDS.fed = ['keep', 'bowl', () => L('Karmienie', 'Кормление', 'Feeding')];
const _plkFeed = OPT.plk;
OPT.plk = () => _plkFeed().concat(L('Karmienie', 'Кормление', 'Feeding'), kName('stool'));
PLK_ICON[3] = 'bowl';
const _plEntryFeed = plEntry;
plEntry = async function (k, aid) {
  const {p, occ} = plFind(k), a = anById(aid); if (!p || !a || p.f.pk !== 3) return _plEntryFeed(k, aid);
  const round = plDone(p, {key: occ}).filter(r => key(r.bird) === key(a.name)).length + 1;
  const f = {plan: p.id, occ, batch: p.id + '|' + occ + (plRequired(p) > 1 ? '|' + round : '')}; if (p.f.place) f.via = p.f.place;
  for (const x of FED_PLAN) if (p.f[x] != null) f[x] = JSON.parse(JSON.stringify(p.f[x])); // the plan's food as the default (fedform.js)
  newAdd({step: 'form', kind: 'fed', target: 'animal', ani: a.id, fv: f, from: 'direct'}); // the feeding page: how much eaten, state, description
};
// «Inny zabieg» goes last in «What»: Kąpiel, Ważenie, Karmienie, Wypróżnienie, Inny zabieg (only the order of buttons; stored pk stay 0–4).
const _planFormFeed = planForm;
planForm = function () {
  const h = _planFormFeed(), re = /<button class="bl-chip phrase" data-fv="pk" data-i="2"[^>]*>[\s\S]*?<\/button>/, m = h.match(re); if (!m) return h;
  const rest = h.replace(re, ''), re3 = /<button class="bl-chip phrase" data-fv="pk" data-i="4"[^>]*>[\s\S]*?<\/button>/, m3 = rest.match(re3); if (!m3) return h;
  return rest.replace(re3, m3[0] + m[0]);
};
