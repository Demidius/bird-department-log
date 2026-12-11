// planfeed.js — v2: «Karmienie» (feeding) as a regular procedure (plans.js), e.g. snakes fed once every few weeks (loads after anprint.js, before main.js).
// New choice in «What» of a regular procedure (index 3 — the stored 0–2 stay). Marking an animal done writes its own record 'fed'
// (type 'obs', f.k 'fed', f.plan / f.occ / f.batch like other entries), so it shows in the animal card and as one row per task in the journals.
KINDS.fed = ['keep', 'bowl', () => L('Karmienie', 'Кормление', 'Feeding')];
const _plkFeed = OPT.plk;
OPT.plk = () => _plkFeed().concat(L('Karmienie', 'Кормление', 'Feeding'));
PLK_ICON[3] = 'bowl';
const _plEntryFeed = plEntry;
plEntry = async function (k, aid) {
  const {p, occ} = plFind(k), a = anById(aid); if (!p || !a || p.f.pk !== 3) return _plEntryFeed(k, aid);
  const round = plDone(p, {key: occ}).filter(r => key(r.bird) === key(a.name)).length + 1;
  const f = {plan: p.id, occ, batch: p.id + '|' + occ + (plRequired(p) > 1 ? '|' + round : '')}; if (p.f.place) f.via = p.f.place;
  const r = await addRecord('fed', a.name, a.species_id, f, '', Date.now());
  toast(L('Zapisano w karcie: ', 'Записано в карточку: ', 'Saved to the card: ') + (suffix(a) || anTitle(a)), {recs: [r.id]});
};
