// calicons.js — calendar: three kinds of marks in a day.
//   green clipboard  — records (done);
//   orange hourglass — expected events that happen by themselves (hatching, fledging, birth…);
//   blue check box   — things the keepers have to do (regular procedures: training, weighing, feeding…; department
//                      reminders; end of a treatment course).
// The day list under the calendar shows the to-do ones as «Do zrobienia: …» with a blue dashed frame.
BirdLog.icons.hourglass = '<path d="M7 3h10M7 21h10"/><path d="M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>';
BirdLog.icons.todo = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/>';
const CAL_TODO_K = ['plan', 'tstart', 'tdose', 'dept'];
const calIsTodo = e => !!(e && e.exp && e.r && CAL_TODO_K.includes(e.r.k));
const _calEventsCi = calEvents;
calEvents = function (...a) { const ev = _calEventsCi.apply(this, a); for (const l of ev.values()) for (const e of l) if (calIsTodo(e)) e.todo = 1; return ev; };
calDayCounts = function (events = []) {
  if (!events.length) return '';
  const todo = events.filter(e => e.exp && e.todo).length, nat = events.filter(e => e.exp && !e.todo).length, rec = events.length - todo - nat;
  const count = (icon, type, label, n) => n ? `<span class="cal-count ${type}" role="img" aria-label="${esc(label + ': ' + n)}" title="${esc(label + ': ' + n)}">${ic(icon, 11, 2.3)}${n}</span>` : '';
  return `<span class="cal-counts">${count('clipboard', 'recorded', L('Wpisy', 'Записи', 'Records'), rec)}${count('hourglass', 'expected', L('Spodziewane zdarzenia', 'Ожидаемые события', 'Expected events'), nat)}${count('todo', 'todo', L('Do zrobienia', 'Нужно сделать', 'To do'), todo)}</span>`;
};
// day list: to-do rows get their own label and frame
function calTodoRows() {
  const pre = [L('Spodziewane: ', 'Ожидается: ', 'Expected: ')], todo = L('Do zrobienia: ', 'Нужно сделать: ', 'To do: ');
  document.querySelectorAll('#app .guessrow[data-rec]:not(.todorow)').forEach(row => {
    const r = D.rec.find(x => x.id === row.dataset.rec); if (!r || !CAL_TODO_K.includes(r.k)) return;
    const b = row.querySelector('b'); if (!b) return;
    const t = [...b.childNodes].find(n => n.nodeType === 3 && pre.some(p => n.nodeValue.startsWith(p)));
    if (!t) return;
    t.nodeValue = todo + t.nodeValue.slice(pre.find(p => t.nodeValue.startsWith(p)).length);
    row.classList.add('todorow');
  });
}
addEventListener('DOMContentLoaded', () => { const _r = render; render = function (...a) { const out = _r.apply(this, a); calTodoRows(); return out; }; });
document.head.insertAdjacentHTML('beforeend', `<style>
:root,[data-theme=light]{--todo:#2b62c4}[data-theme=dark]{--todo:#8fb4ff}
.cal-count.todo{color:var(--todo)}
.guessrow.todorow{outline-color:var(--todo)}
</style>`);
