// 圏外でも開けるように、アプリの画面を端末に保存しておく
const CACHE = 'number-plate-quest-v1';
const FONTS = ['https://fonts.googleapis.com', 'https://fonts.gstatic.com'];
const FILES = ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.png'];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request('./', { cache: 'reload' }));
    await Promise.allSettled(FILES.map(f => cache.add(f)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(k => k.startsWith('number-plate-quest-') && k !== CACHE);
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function save(key, res) {
  if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
  return res;
}

// 画面：まずネットから最新版。つながらない・4秒たっても来ないときは、保存しておいたもの
async function page(request, e) {
  const net = fetch(request).then(res => save('./', res));
  e.waitUntil(net.catch(() => {}));
  const saved = () => caches.match('./');
  try {
    return await Promise.race([net, new Promise((_, no) => setTimeout(() => no(new Error('slow')), 4000))]);
  } catch {
    return (await saved()) || net;
  }
}

// 画像・文字：保存しておいたものをすぐ出し、裏で新しくする
async function asset(request, e) {
  const net = fetch(request).then(res => save(request, res));
  e.waitUntil(net.catch(() => {}));
  return (await caches.match(request)) || net;
}

self.addEventListener('fetch', e => {
  const { request } = e;
  const { origin } = new URL(request.url);
  if (request.method !== 'GET') return;
  if (request.mode === 'navigate') e.respondWith(page(request, e));
  else if (origin === self.location.origin || FONTS.includes(origin)) e.respondWith(asset(request, e));
  // 地図サービスへの問い合わせは、そのまま通す
});
