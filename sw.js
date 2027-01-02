/* Çevrimdışı ve anında açılış: sayfa ve dosyalar önce telefondaki kopyadan gelir, internet beklenmez.
   Arkada yeni sürüm indirilir; sayfa değiştiyse açık sekmeye 'ayla-new' denir, uygulamaya dönülünce yenilenir.
   Uygulama öne gelince sayfa 'ayla-check' der; yeni sürüm varsa indirilip yalnızca ona haber verilir.
   Bu dosyayı değiştirirsen CACHE adındaki sürümü artır. */
var CACHE = 'ayla-v3';
var PAGE = './';
var ASSETS = ['./', 'fonts/fraunces.woff2', 'fonts/nunito.woff2', 'ayla.webp', 'ayla.jpg',
  'manifest.webmanifest', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('ayla-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function tell() {                                   // yeni açılan sayfa hazır olsun diye biraz bekle
  return new Promise(function (r) { setTimeout(r, 2500); }).then(function () {
    return self.clients.matchAll({ type: 'window' });
  }).then(function (cs) { cs.forEach(function (c) { c.postMessage('ayla-new'); }); });
}

function freshPage(req) {                           // ağdan al, sakla; öncekinden farklıysa haber ver
  return fetch(req).then(function (res) {
    if (!res || !res.ok) return res;
    var keep = res.clone(), look = res.clone();
    return caches.open(CACHE).then(function (c) {
      return c.match(PAGE).then(function (old) {
        return Promise.all([old ? old.text() : null, look.text()]).then(function (t) {
          return c.put(PAGE, keep).then(function () { return { res: res, changed: t[0] !== null && t[0] !== t[1] }; });
        });
      });
    });
  });
}

self.addEventListener('message', function (e) {
  if (e.data !== 'ayla-check') return;
  e.waitUntil(freshPage(new Request(PAGE, { cache: 'no-cache' })).then(function (r) {   // sunucuya sor, tarayıcı önbelleğine güvenme
    if (r && r.changed && e.source) e.source.postMessage('ayla-new');
  }, function () { /* internet yok */ }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // dış adresler (eski TV'lerin emoji fontu) olduğu gibi

  if (req.mode === 'navigate') {                                              // sayfanın kendisi, ?theme=… gibi eklerle de
    var net = freshPage(req);
    e.respondWith(caches.match(PAGE).then(function (hit) {
      if (hit) {
        e.waitUntil(net.then(function (r) { if (r && r.changed) return tell(); }, function () { /* internet yok */ }));
        return hit;
      }
      return net.then(function (r) { return r && r.res ? r.res : r; }, function () { return Response.error(); });
    }));
    return;
  }

  e.respondWith(caches.match(req).then(function (hit) {                     // önce saklanan, arkada tazele
    var net = fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    }, function () { return hit; });
    if (hit) { e.waitUntil(net.then(null, function () { /* yoksay */ })); return hit; }
    return net;
  }));
});
