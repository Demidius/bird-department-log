// orient.js — v2: a phone stays upright (loads before main.js).
// Android, installed app: the screen is locked in portrait. Where a page cannot lock it (iPhone, a browser tab), the app
// turns against the phone, so it keeps the upright look. Taps, swipes (calendar), the photo frame and the temperature chart
// follow the turned layout through ptXY / ptFrac. A phone on its side keeps the phone layout (pc.js: windows under 500px
// high are not «computer»). Tablets and computers (short side of the screen 600px or more) turn as usual.
const isPhoneDev = () => Math.min(screen.width, screen.height) < 600 &&
  (navigator.maxTouchPoints > 0 || matchMedia('(any-pointer: coarse)').matches);

if (isPhoneDev()) document.querySelector('link[rel="manifest"]').href = '../manifest-phone.webmanifest';

function phoneUpright() {
  const h = document.documentElement, orientation = screen.orientation;
  const angle = orientation?.angle ?? window.orientation ?? 0;
  // A keyboard can shorten the viewport while the device is still upright.
  const sideways = orientation?.type ? orientation.type.startsWith('landscape') :
    typeof window.orientation === 'number' ? Math.abs(window.orientation) === 90 : screen.width > screen.height;
  const land = isPhoneDev() && sideways && innerWidth > innerHeight;
  h.classList.toggle('rot', land);
  h.dataset.rot = land ? (angle === 270 || angle === -90 ? 'r' : 'l') : '';
  h.style.setProperty('--vw', innerWidth + 'px');
  h.style.setProperty('--vh', innerHeight + 'px');
}
async function lockUp() {
  if (!isPhoneDev() || !screen.orientation?.lock) return;
  try { await screen.orientation.lock('portrait-primary'); } catch { /* The rotated layout handles browser tabs. */ }
}
function resumeUpright() { phoneUpright(); lockUp(); }
resumeUpright();
addEventListener('pointerdown', lockUp, {once: true});
addEventListener('pageshow', resumeUpright);
document.addEventListener('visibilitychange', () => { if (!document.hidden) resumeUpright(); });
addEventListener('resize', phoneUpright);
if (screen.orientation) screen.orientation.addEventListener('change', phoneUpright);
else addEventListener('orientationchange', phoneUpright);
// pointer position in the app's own axes (the app may be turned against the screen): [x, y] and fractions inside an element
function ptXY(e) {
  const r = document.documentElement.dataset.rot, X = e.clientX, Y = e.clientY;
  return r === 'l' ? [innerHeight - Y, X] : r === 'r' ? [Y, innerWidth - X] : [X, Y];
}
function ptFrac(el, e) {
  const r = document.documentElement.dataset.rot, b = el.getBoundingClientRect(), X = e.clientX, Y = e.clientY;
  if (r === 'l') return [(b.bottom - Y) / b.height, (X - b.left) / b.width];
  if (r === 'r') return [(Y - b.top) / b.height, (b.right - X) / b.width];
  return [(X - b.left) / b.width, (Y - b.top) / b.height];
}
document.head.insertAdjacentHTML('beforeend', '<style>@media screen{html.rot,html.rot body{overflow:hidden}html.rot #shell{inset:auto;top:0;left:0;width:var(--vh);height:var(--vw);max-width:none;margin:0;transform-origin:0 0}'
  + 'html.rot[data-rot=l] #shell{transform:translateY(var(--vh)) rotate(-90deg)}html.rot[data-rot=r] #shell{transform:translateX(var(--vw)) rotate(90deg)}'
  + 'html.rot #shell .app{flex-direction:column}html.rot #shell .app>.bl-nav{display:grid}'
  + 'html.rot .pkt{max-height:calc(var(--vw) * .6)}html.rot .frsh{max-height:calc(var(--vw) * .94)}html.rot .lbimg img{max-height:calc(var(--vw) * .74)}html.rot .repm{left:0;right:0;top:auto;bottom:0;transform:none;width:auto;max-height:calc(var(--vw) * .92);border-radius:var(--radius-sheet) var(--radius-sheet) 0 0}}</style>');
