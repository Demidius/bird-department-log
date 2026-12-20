// notes.js — «Notatka» in every category (owner, 20.12.2026): a neutral note, the second button of each category in «Co zapisać?»
// (after «Zaplanuj»). Its own kind per category so the journal colours and groups it there: hnote (Zdrowie), onote (Obserwacja),
// bnote (Rozród), knote (Utrzymanie). The form is the plain one: who, «Opis» (required), when, photos. Labels also in the notify / report Edge Functions.
const NOTE_KINDS = {health: 'hnote', obs: 'onote', breed: 'bnote', keep: 'knote'};
for (const [g, k] of Object.entries(NOTE_KINDS)) {
  KINDS[k] = [g, 'pen', () => L('Notatka', 'Заметка', 'Note')];
  if (!WHAT[g].includes(k)) WHAT[g].unshift(k);
  if (typeof KW_SYN === 'object') KW_SYN['k:' + k] = 'notatka komentarz notka zapiska';
}
const isNoteKind = k => Object.values(NOTE_KINDS).includes(k);
const _saveFormNt = saveForm;
saveForm = function () {
  const f = F();
  if (f && isNoteKind(f.kind) && !String(f.note || '').trim()) { f.err = L('Dodaj opis', 'Добавь описание', 'Add a description'); return render(); }
  return _saveFormNt.apply(this, arguments);
};
