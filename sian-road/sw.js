/* ============================================================
   시안 로드 (SIAN ROAD) PWA — Service Worker
   - 앱 껍데기(index.html · manifest · 아이콘 · 가족 페이지)를 오프라인 캐시
   - 화면(navigation)은 네트워크 우선 → 끊기면 캐시로 즉시 열림
   - 외부 요청(script.google.com Apps Script API)은 건드리지 않는다
   ============================================================ */
var VERSION = 'sian-road-pwa-v1-20261230';
var CACHE = VERSION;
var PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './family/',
  './family/index.html',
  './family/manifest.json',
  './family/icon-192.png',
  './family/icon-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(PRECACHE.map(function (u) {
        return cache.add(new Request(u, { cache: 'reload' })).catch(function () { /* 없는 파일은 무시 */ });
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) {
        return k.indexOf('sian-road-pwa-') === 0 && k !== CACHE;
      }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function keyFor(req) {
  var url = new URL(req.url);
  return new Request(url.origin + url.pathname, { method: 'GET' });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Apps Script API 등 외부 요청은 그대로

  event.respondWith((function () {
    if (req.mode === 'navigate') {
      // 네트워크 우선 → 실패하면 캐시(앱 껍데기)로 즉시
      return fetch(req, { cache: 'no-store' }).then(function (fresh) {
        if (fresh && fresh.ok) {
          var copy = fresh.clone();
          caches.open(CACHE).then(function (c) { c.put(keyFor(req), copy); });
        }
        return fresh;
      }).catch(function () {
        return caches.open(CACHE).then(function (c) {
          return c.match(keyFor(req), { ignoreSearch: true })
            .then(function (hit) { return hit || c.match('./index.html') || c.match('./'); })
            .then(function (hit) {
              if (hit) return hit;
              return new Response('오프라인 상태예요. 인터넷에 연결한 뒤 다시 열어 주세요.', {
                status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
              });
            });
        });
      });
    }
    // 같은 출처의 정적 파일(manifest·아이콘): 네트워크 우선, 실패 시 캐시
    return fetch(req).then(function (fresh) {
      if (fresh && fresh.ok) {
        var copy = fresh.clone();
        caches.open(CACHE).then(function (c) { c.put(keyFor(req), copy); });
      }
      return fresh;
    }).catch(function () {
      return caches.open(CACHE).then(function (c) { return c.match(keyFor(req), { ignoreSearch: true }); })
        .then(function (hit) { return hit || Response.error(); });
    });
  })());
});

self.addEventListener('message', function (event) {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});
