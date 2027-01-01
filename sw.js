/* Çevrimdışı çalışma: sayfa internetsizken de son haliyle açılsın.
   Sayfa (index.html): önce ağ; ağ yoksa ya da 4 sn'de yanıt gelmezse saklanan son sürüm.
   Diğer dosyalar (yazı tipi, fotoğraf, simge): önce saklanan, arkada sessizce tazelenir.
   Bu dosyayı değiştirirsen CACHE adındaki sürümü artır. */
var CACHE = 'ayla-v1';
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

function savePage(res) {
  if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(PAGE, copy); }); }
  return res;
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;   // dış adresler (eski TV'lerin emoji fontu) olduğu gibi

  if (req.mode === 'navigate') {                                              // sayfanın kendisi, ?theme=… gibi eklerle de
    e.respondWith(new Promise(function (resolve) {
      var done = false;
      function fromCache() {
        if (done) return;
        caches.match(PAGE).then(function (hit) { if (!done && hit) { done = true; resolve(hit); } });
      }
      var timer = setTimeout(fromCache, 4000);                                // zayıf bağlantıda bekletmesin
      fetch(req).then(function (res) {
        clearTimeout(timer); savePage(res);
        if (!done) { done = true; resolve(res); }
      }, function () {
        clearTimeout(timer);
        caches.match(PAGE).then(function (hit) {
          if (!done) { done = true; resolve(hit || Response.error()); }
        });
      });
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
