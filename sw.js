const CACHE = 'gestor-viajes-v2';
const SHELL = ['/', '/index.html'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);

  // NEVER intercept: Firebase, Google auth, Google APIs, Drive
  // Intercepting these breaks signInWithRedirect
  const passThrough = [
    'firebase', 'firestore', 'googleapis', 'gstatic',
    'google.com', 'accounts.google', 'drive.google',
    'identitytoolkit', 'securetoken'
  ];
  if (passThrough.some(h => url.hostname.includes(h))) {
    e.respondWith(fetch(e.request));
    return;
  }

  // Also pass through the redirect callback URL (__/auth/handler)
  if (url.pathname.startsWith('/__/auth/')) {
    e.respondWith(fetch(e.request));
    return;
  }

  // Cache-first for app shell assets
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (res.ok && e.request.method === 'GET' && url.protocol === 'https:') {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      }).catch(() => caches.match('/index.html'));
    })
  );
});
