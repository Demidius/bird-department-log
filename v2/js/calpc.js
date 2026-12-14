// Computer calendar (screens at least 1000px wide): the month fills the left column, the chosen day's list sits in the right
// column; a record opened from the list replaces the day there, its «back» button returns to the day.
const calPCWide = () => typeof isPC === 'function' && isPC() && innerWidth >= 1000;
// big screens (from about 1536×864: window 1500×700 and more): the month squeezed to the top, the day's records under it in two packed columns (no gaps), without the day title, the right column only for the open card
const calPCBig = () => calPCWide() && innerWidth >= 1500 && innerHeight >= 700;
addEventListener('DOMContentLoaded', () => {
  const _scrCalPC = currentScreen;
  currentScreen = function () {
    const h = _scrCalPC();
    if (!calPCWide() || h.indexOf('pccalcol') < 0) return h;
    const a = h.indexOf('<div class="pccalday">'), b = h.indexOf('</section><section class="pc-det"');
    if (a < 0 || b < 0 || a > b) return h;
    if (calPCBig()) return h.replace('pc-list pccalcol', 'pc-list pccalcol pccalbig');
    const day = h.slice(a, b), list = h.slice(0, a).replace('pc-list pccalcol', 'pc-list pccalcol pccalfull');
    if (st.scr !== 'cal') return list + h.slice(b);
    return list + `</section><section class="pc-det pccalright">${day}</section>`;
  };
});
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 1000px) and (min-height: 500px){'
  + '.pc-list.pccalfull{flex:1 1 0;width:auto;max-width:none;min-width:340px}'
  + '.pccalfull>.hd .sub,.pccalfull>.hd .dz{white-space:nowrap}'
  + '.pccalfull .pccal{flex:1;min-height:0;padding:12px 14px 14px}'
  + '.pccalfull .pccal-top{margin-bottom:8px}.pccalfull .pccal-top h2{font-size:19px}'
  + '.pccalfull .pcgrid{flex:none;min-height:0;grid-auto-rows:minmax(clamp(52px, calc((100cqw - 2px) / 7 * .9), 120px),auto)}'
  + '.pccalfull .pcgrid .dw{text-align:center}'
  + '@container (max-width: 480px){.pccalfull .pcgrid .dw{padding:7px 4px 5px;font-size:10px}.pccalfull .pcd{padding:4px 5px;gap:2px}.pccalfull .pcd .n{width:24px;height:24px;font-size:13px}.pccalfull .pcgrid .pcd .cal-counts{font-size:11.5px;gap:3px;row-gap:1px}.pccalfull .pcgrid .pcd .cal-count{gap:1px}.pccalfull .pcgrid .pcd .cal-count svg{width:12px;height:12px}}'
  + '.app>.pccalfull ~ .pc-det{flex:0 1 800px;width:auto;min-width:420px;display:flex;flex-direction:column}'
  + '.pccalright .pccalday{flex:1;min-height:0;display:flex;flex-direction:column;border-top:0}'
  + '.pccalright .pccalday .pcdayh{display:flex!important}'
  + '.pccalright .pcdayl{flex:1;min-height:0;padding:14px 20px 40px}'
  + '.pccalright .pcdayl .stack{display:block;columns:330px 2;column-gap:10px}.pccalright .pcdayl .stack>*{margin:0 0 10px;break-inside:avoid;width:100%;box-sizing:border-box}.pccalright .pcdayl .stack>.empty{column-span:all}}</style>');
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 1500px) and (min-height: 700px){'
  + '.pc-list.pccalbig{flex:1 1 0;width:auto;max-width:none;min-width:0}'
  + '.app>.pccalbig ~ .pc-det{flex:0 1 min(800px, 46vw);width:auto;min-width:420px}'
  + '.pccalbig .pccal{padding:10px 20px 10px}.pccalbig .pccal-top{margin-bottom:8px}.pccalbig .pccal-top h2{font-size:20px}'
  + '.pccalbig .pcgrid{grid-auto-rows:clamp(44px, 6.5vh, 62px)}.pccalbig .pcgrid .dw{text-align:center;padding:7px 6px 5px}'
  + '.pccalbig .pcd{flex-direction:row;align-items:flex-start;gap:10px;padding:clamp(6px, 1vh, 8px) 10px}.pccalbig .pcd .cal-counts{margin-top:5px}'
  + '.pccalbig .pccalday .pcdayh{display:none!important}'
  + '.pccalbig .pccalday .pcdayl{padding:14px 20px 30px}'
  + '.pccalbig .pccalday .stack{display:block;columns:2;column-gap:10px}.pccalbig .pccalday .stack>*{margin:0 0 10px;break-inside:avoid;width:100%;box-sizing:border-box}.pccalbig .pccalday .stack>.empty{column-span:all}}</style>');
// horizontal tablet and other tall windows with the narrow month: day rows tall enough for all three marks one under another
document.head.insertAdjacentHTML('beforeend', '<style>@media (min-width: 1000px) and (min-height: 700px){.pccalfull .pcgrid{flex:none;grid-template-rows:auto!important;grid-auto-rows:minmax(84px,auto)}.pccalfull .pcd .cal-counts{row-gap:3px}}</style>');
