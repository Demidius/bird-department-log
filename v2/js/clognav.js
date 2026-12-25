// clognav.js — «Więcej» → «Dziennik zmian»: each row opens what it is about (animal, record, species, place, drug, the photo's owner;
// an account for the admin). Replaces clogScreen from views.js; the list is a flex column (.cllist) so the species grid rule does not apply.
// A change-log row opens what it is about: the animal, record, species, place, drug, the photo's owner or (admin) the account.
// Deleted rows and objects no longer loaded stay plain text. Ids come from change_log.entity_id (photos: extra.owner).
function clTarget(id) {
  if (!id) return '';
  if (anById(id)) return `data-ani="${esc(id)}"`;
  if (D.rec.some(r => r.id === id)) return `data-rec="${esc(id)}"`;
  if (spBy(id)) return `data-sp="${esc(id)}"`;
  if (plById(id)) return `data-plc="${esc(id)}"`;
  if (typeof drBy === 'function' && drBy(id)) return `data-drug="${esc(id)}"`;
  return '';
}
function clGo(e) {
  if (e.kind === 'dev' || e.action === 'delete' || !e.entity_id) return '';
  if (e.entity === 'photos') { const ph = (D.ph || []).find(p => p.id === e.entity_id); return clTarget((e.extra && e.extra.owner) || (ph && ph.owner_id)); }
  if (e.entity === 'profiles') return isAdmin() && D.prof.has(e.entity_id) ? `data-uform="${esc(e.entity_id)}"` : '';
  return clTarget(e.entity_id);
}
clogScreen = function () {
  const tab = st.cltab || 'all', list = D.log.filter(e => tab === 'all' || e.kind === tab).slice(0, 200);
  const ENT = {studies: L('badanie', 'исследование', 'study'), records: L('wpis', 'запись', 'record'), collection: L('zwierzę', 'животное', 'animal'), species: L('gatunek', 'вид', 'species'), enclosures: L('miejsce', 'место', 'place'), photos: L('zdjęcie', 'фото', 'photo'), profiles: L('konto', 'аккаунт', 'account'), app: L('aplikacja', 'приложение', 'app')};
  const ACT = {insert: L('dodał(a)', 'добавил(а)', 'added'), update: L('zmienił(a)', 'изменил(а)', 'changed'), delete: L('usunął(ęła)', 'удалил(а)', 'deleted'), note: ''};
  return `${head(L('Dziennik zmian', 'Журнал изменений', 'Change log'))}<div class="chiprow"><div class="bl-chips nowrap">${[['all', L('Wszystko', 'Все', 'All')], ['user', L('Ludzie', 'Люди', 'People')], ['ai', 'AI'], ['dev', L('Rozwój', 'Разработка', 'Development')]].map(([k, l]) => `<button class="bl-chip" data-cltab="${k}" aria-pressed="${tab === k}">${l}</button>`).join('')}</div></div>
  <div class="scroll"><div class="stack cllist">${list.map(e => { const who = e.kind === 'ai' ? 'AI' : e.kind === 'dev' ? 'v' + (e.ver || '') : nameOf(e.actor); const at = new Date(e.at).getTime(), go = clGo(e), tag = go ? 'button' : 'div';
    return `<${tag} class="cl${go ? ' go' : ''}" ${go}><span class="bl-av sm2 ${e.kind}">${e.kind === 'dev' ? ic('pen', 14) : esc(String(who).slice(0, 2).toUpperCase())}</span><div><p>${deptBadge(e.department)} <b>${esc(who)}</b> ${e.kind === 'dev' ? esc(devText(e)) : `${ACT[e.action] || e.action} ${ENT[e.entity] || e.entity}${e.label ? ': ' + esc(e.label) : ''}${e.fields && e.fields.length && e.action === 'update' ? ` <span class="muted">(${esc(e.fields.join(', '))})</span>` : ''}`}</p><small>${relDay(at)} ${fTime(at)}</small></div>${go ? `<span class="chev">${ic('chev', 16, 2.4)}</span>` : ''}</${tag}>`; }).join('') || `<p class="empty">${L('Pusto', 'Пусто', 'Empty')}</p>`}</div></div>`;
};
document.head.insertAdjacentHTML('beforeend', '<style>.stack.cllist{display:flex!important;flex-direction:column;gap:8px}.cl.go{width:100%;border:0;text-align:left;font:inherit;color:inherit;cursor:pointer;align-items:center}.cl.go>div{flex:1;min-width:0}.cl.go .chev{color:var(--muted);flex:none}.cl.go:active{filter:brightness(.96)}</style>');
