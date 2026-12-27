const CACHE = 'benzin-v1';
const PAGE = new URL('./index.html', self.location).href;
const LIBS = ['cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add(PAGE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('benzin-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const tag = r => (r.headers.get('etag') || r.headers.get('last-modified') || '').replace(/^W\//, '');

// Sadece küçük bir kontrol isteği atar; oyun değiştiyse yenisini indirir.
async function update(cache, old) {
  try {
    const head = await fetch(PAGE, { method: 'HEAD', cache: 'no-store' });
    if (!head.ok || tag(head) === tag(old)) return;
    const fresh = await fetch(PAGE, { cache: 'no-cache' });
    if (fresh.ok) await cache.put(PAGE, fresh);
  } catch (err) {}
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const path = url.origin + url.pathname;

  if (path === PAGE || path === new URL('./', self.location).href) {
    const work = caches.open(CACHE).then(async cache => {
      const old = await cache.match(PAGE);
      if (old) return { res: old.clone(), after: update(cache, old) };
      const res = await fetch(req);
      return { res, after: res.ok ? cache.put(PAGE, res.clone()) : null };
    });
    e.respondWith(work.then(w => w.res));
    e.waitUntil(work.then(w => w.after).catch(() => {}));
  } else if (LIBS.includes(url.hostname)) {
    e.respondWith(caches.open(CACHE).then(async cache => {
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    }));
  }
});
