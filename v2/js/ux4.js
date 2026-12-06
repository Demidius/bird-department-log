// ux4.js — v2: further small touches (continues ux3.js; loads after exports.js, before main.js). New small changes go here.
// 1) Computer / tablet «Now»: the 1–5 score buttons of an observation sit to the right of the text: text 2/3, buttons 1/3,
//    the buttons in 2 rows of 3 (1 2 3 / 4 5 ⋯), from a list column of 500px (pc.js kept them under the text below 680px).
//    The column width comes as the class cw440 on .pc-list (name kept; set from 500px), set after every render and on resize (no container query —
//    see the note in pc.js).

/* 1) score buttons to the right of the text */
const ux4Size = () => { const l = document.querySelector('.pc-list'); if (l) l.classList.toggle('cw440', l.clientWidth >= 500); };
addEventListener('DOMContentLoaded', () => { const _r = render; render = function () { _r(); ux4Size(); }; });
addEventListener('resize', ux4Size);
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 700px) and (min-height: 500px){'
  + '.pc-list.cw440 .bl-task:has(.bl-score):has(> .acts){grid-template-columns:auto minmax(0,2fr) minmax(0,1fr) auto;align-items:center}'
  + '.pc-list.cw440 .bl-task:has(.bl-score)>.bl-badge{align-self:start}.pc-list.cw440 .bl-task:has(.bl-score)>.tt{min-width:0}'
  + '.pc-list.cw440 .bl-task:has(.bl-score)>.acts{grid-column:3;grid-row:1;margin:0;align-self:center;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}'
  + '.pc-list.cw440 .bl-task:has(.bl-score)>.when{grid-column:4;grid-row:1;align-self:start;min-width:34px;text-align:right}'
  + '.pc-list.cw440 .bl-task .acts>.bl-score{display:contents}.pc-list.cw440 .bl-task .bl-score button,.pc-list.cw440 .bl-task:has(.bl-score) .acts>.bl-btn.icon{width:auto;min-width:0;height:36px;min-height:36px;padding:0;font-size:14px;border-radius:9px}}</style>');
