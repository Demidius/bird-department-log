// scrollbars.js — computers and laptops (a mouse or touchpad: hover + fine pointer): a thin scrollbar on the right of every
// scrolling area (lists, cards, sheets, the PC panes; at the bottom of horizontal chip rows). It shows only while the mouse is over
// that area and hides when the mouse leaves. The space for it is always kept, so nothing moves when it appears.
// Phones and tablets keep hidden scrollbars (they scroll with a finger). The comment box keeps its own rule (ux2.js).
document.head.insertAdjacentHTML('beforeend', `<style>
@media (hover:hover) and (pointer:fine) {
  html body *:not(.cbar textarea){scrollbar-width:thin!important;scrollbar-color:transparent transparent}
  html body *:not(.cbar textarea):hover{scrollbar-color:color-mix(in srgb,var(--ink) 38%,transparent) transparent}
  html body *:not(.cbar textarea)::-webkit-scrollbar{display:block!important;width:8px;height:8px}
}
</style>`);
