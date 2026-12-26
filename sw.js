// Offline shell for the bird department log.
// Pages and scripts come from the network first, so updates show at once;
// the cached copy is used only when there is no connection.
// 'no-cache' asks the server every time (a cheap 304 when nothing changed),
// otherwise the browser keeps GitHub Pages files for up to 10 minutes after a release.
const CACHE = 'zoo-log-v129';
const SHELL = ['./', 'index.html', 'v2/', 'v2/index.html', 'v2/app.css', 'v2/js/orient.js', 'v2/js/ds.js', 'v2/js/base.js', 'v2/js/model.js', 'v2/js/views.js', 'v2/js/forms.js', 'v2/js/breed.js', 'v2/js/temp.js', 'v2/js/weather.js', 'v2/js/groups.js', 'v2/js/avatars.js', 'v2/js/dept.js', 'v2/js/picker.js', 'v2/js/polish.js', 'v2/js/schedule.js', 'v2/js/tints.js', 'v2/js/links.js', 'v2/js/refs.js', 'v2/js/drugs.js', 'v2/js/ux.js', 'v2/js/ux2.js', 'v2/js/pc.js', 'v2/js/ux3.js', 'v2/js/qrcode.js', 'v2/js/qrcard.js', 'v2/js/report.js', 'v2/js/settings.js', 'v2/js/frame.js', 'v2/js/expect.js', 'v2/js/select.js', 'v2/js/departments.js', 'v2/js/sync.js', 'v2/js/feeding.js', 'v2/js/exports.js', 'v2/js/notify.js', 'v2/js/ntfpause.js', 'v2/js/ux4.js', 'v2/js/place.js', 'v2/js/plans.js', 'v2/js/weigh.js', 'v2/js/planntf.js', 'v2/js/anprint.js', 'v2/js/planfeed.js', 'v2/js/fedform.js', 'v2/js/addnew.js', 'v2/js/clognav.js', 'v2/js/qrcopy.js', 'v2/js/reports.js', 'v2/js/arrdate.js', 'v2/js/appname.js', 'v2/js/appshare.js', 'v2/js/photoswipe.js', 'v2/js/photozoom.js', 'v2/js/photohq.js', 'v2/js/weightchart.js', 'v2/js/rxstart.js', 'v2/js/scrollbars.js', 'v2/js/updcheck.js', 'v2/js/calicons.js',
  'v2/js/calpc.js', 'v2/js/spdesc.js', 'v2/js/feedback.js', 'v2/js/panes.js', 'v2/js/frames.js', 'v2/js/tasks.js', 'v2/js/kindmenu.js', 'v2/js/entry.js', 'v2/js/tags.js', 'v2/js/charts.js', 'v2/js/scales.js', 'v2/js/ids.js', 'v2/js/course.js', 'v2/js/asearch.js', 'v2/js/euth.js', 'v2/js/notes.js', 'v2/js/mynotes.js', 'v2/js/watchdays.js', 'v2/js/jsort.js', 'v2/js/research.js', 'v2/js/studyplan.js', 'v2/js/demo.js', 'v2/js/testmode.js', 'v2/js/main.js', 'manifest.webmanifest', 'manifest-phone.webmanifest', 'icon.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req, {cache: 'no-cache'}).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, {ignoreSearch: true}).then(r => r || (req.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
// Push notifications (v2/js/notify.js, supabase/functions/notify): show it; a tap opens the app on the card it is about.
// Icons as small PNG data (notifications cannot show the SVG app icon): app icon 128 px and the white bird for the status bar.
const NTF_ICON = 'data:image/png;base64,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';
const NTF_BADGE = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAEgAAABIBAMAAACnw650AAAAGFBMVEX///////////8AAAD///////////////83Hk21AAAACHRSTlOg0W8A/AQxUI8zV9YAAANiSURBVHja3ZbNbxtVFMV/vk7ThipfTlEgHy8vQ0RZkOAkRhESixFliVCVPwD1P6P/QCHQLkubjw0SpAk2ZUHlydPYEiEomsmHBElmnlmMHXvGTrKGWT1fHZ17fObdeya3zM2P8B8F9fUuO+DdAHI8D0SZ69qJJ6XTJeXr60Bqbqc6vfftgt8q5Lod1/VtFyAao9kwP9HV7OiVmxx+yjWuAs3ebZXGVwiv0GSfXR4r/hWaJC4APx89AOJ71vRkUkvAqwelwjrk13oziX5ZJBozkPeKSGB7gi7uwUZRgx2qEZ30ZNKjBmZCjCCDMIrXrUlkDfJlUw8WlNqFIU+6QfpNEZ4rve3UfRPCk89sN8ieQrwqNZczFFDaKUvWcTkeh779MHcb+y5nI8DUZJBh0uftc9PtPpttZ0+BC62m17ndLMVZTVLTQP4bzLI3pZJav5/RlJs6B3jvz4Y6OwhGPtmHeJGMJvUUgHON7yRElbkXXppJTu5DJMj4nSAIGRnd57eGDtOa9ATw8S6sd7xvkxFun0L0IoTjyxGw2ZspdRdeO49gMSms9RgpNQ98ySHkkoIBnQGJPAZbNntw0cLwMMtUdaGi20qA5rS0LZhxQlj5+4gB7BkguQ+adG0mkTWwZcOtVmUaoqzwN0XYUC1BgAfip0Hqc4hXE0EigCpdLibp/G/9xsAs3GoVdjIWJJcb1Bg0AHwXhtKOt7oJj+Fl09p4KbVV5DiAvv2AXGEc9lZCOfrxHTgIUkwTQFUBvwOPQE0WoaJSwtWvEC2BqFOIysbxnwFfpdah5IZAAotTLYAMG7tQA3tiO5n0JFDVjjZloGrtdI3E2g7hw99rojkvOP70LYhnfXUCRKVG2AGSk/tQYdaZqwCvFyt3AbbuBJ1Ms0P/QN37Y+AAoD5QAIgWh8OO2BDWXCi1vG9urNrbXur6+m53LGwWbCrK1Hw3Zmu+nT9I831nMV84pmP8l5ubu/3Eefho06ZDUY0aWArJjfCXT/R+42u3M+wSkP+di/0h+TUI2+l5SUCCCxuricJDcPildwbHD60BRAbBqB5pblWRft/cEPn+5vMpdVPkWx2Xm0IbIKBb493peGv3wcw6W9Z8SHScap8JoHzxEJ/FeJdrQCAWba7/VhHHgnE01zP9r77E/gXQUjFlNS+dlgAAAABJRU5ErkJggg==';
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = {body: e.data ? e.data.text() : ''}; }
  e.waitUntil(self.registration.showNotification(d.title || 'ZooJournal', {body: d.body || '', icon: NTF_ICON, badge: NTF_BADGE, tag: d.tag || undefined, data: {url: d.url || './'}}));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const root = new URL(self.registration.scope);
  const target = new URL(e.notification.data?.url || './', root);
  if (target.origin !== root.origin) return;
  // Older push payloads still name the v2 directory.
  const paths = ['', 'index.html', 'v2', 'v2/', 'v2/index.html'].map(p => root.pathname + p);
  if (paths.includes(target.pathname)) target.pathname = root.pathname;
  const url = target.href;
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(list => {
    const c = list.find(x => paths.includes(new URL(x.url).pathname));
    if (c) { c.postMessage({ntfOpen: url}); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
