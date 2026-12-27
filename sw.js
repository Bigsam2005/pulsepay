const CACHE_NAME = 'pulsepay-v10';
const APP_SHELL = [
  '/',
  '/index.html',
  '/style.css',
  '/app.js',
  '/manifest.json',
  '/icon-192%20(4).png'
];

const OFFLINE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>PulsePay — Offline</title>
  <style>
    body{margin:0;min-height:100vh;background:#090d16;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center}
    .card{max-width:340px;background:#111827;border:1px solid rgba(6,182,212,.28);border-radius:22px;padding:28px 22px;box-shadow:0 20px 45px rgba(0,0,0,.5)}
    .logo{width:64px;height:64px;margin:0 auto 14px;border-radius:18px;background:linear-gradient(135deg,#06b6d4,#10b981);display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:900;color:#061018}
    h2{margin:0 0 8px;font-size:20px;font-weight:800}
    p{margin:0 0 20px;font-size:13px;line-height:1.5;color:#94a3b8}
    button{width:100%;padding:13px;border:none;border-radius:12px;background:linear-gradient(135deg,#06b6d4,#10b981);color:#041017;font-size:14px;font-weight:800;cursor:pointer}
  </style>
</head>
<body>
  <div class="card">
    <div class="logo">P</div>
    <h2>You're Offline</h2>
    <p>No mobile data or Wi-Fi detected. Turn on your data connection or switch SIMs and tap retry to open PulsePay.</p>
    <button onclick="window.location.reload()">↻ Retry Connection</button>
  </div>
</body>
</html>`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // Only cache same-origin app files (never cache Supabase API calls)
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkRes;
      })
      .catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          const cachedHome = await caches.match('/index.html');
          if (cachedHome) return cachedHome;
          return new Response(OFFLINE_HTML, {
            headers: { 'Content-Type': 'text/html; charset=utf-8' }
          });
        }
        return new Response('', { status: 503 });
      })
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'PulsePay',
    body: 'You have a new wallet update.',
    url: '/',
    tag: 'pulsepay-general'
  };

  if (event.data) {
    try {
      const data = event.data.json();
      payload = { ...payload, ...data };
    } catch (e) {
      payload.body = event.data.text();
    }
  }

  const options = {
    body: payload.body,
    icon: '/icon-192%20(4).png',
    badge: '/icon-192%20(4).png',
    tag: payload.tag,
    renotify: true,
    data: {
      url: payload.url || '/'
    }
  };

  event.waitUntil(
    self.registration.showNotification(payload.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus().then((focusedClient) => {
            if (focusedClient && 'navigate' in focusedClient && targetUrl !== '/') {
              return focusedClient.navigate(targetUrl);
            }
          });
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
              
