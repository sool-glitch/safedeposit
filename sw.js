
const CACHE = 'safedeposit-v2';

const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg'
];

// تثبيت Service Worker وتخزين الملفات الأساسية
self.addEventListener('install', event => {
  self.skipWaiting();

  event.waitUntil(
    caches.open(CACHE).then(cache =>
      cache.addAll(ASSETS).catch(error => {
        console.warn('Some assets could not be cached:', error);
      })
    )
  );
});

// تفعيل النسخة الجديدة وحذف النسخ القديمة الخاصة بـ SafeDeposit فقط
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key =>
            key.startsWith('safedeposit-') && key !== CACHE
          )
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// معالجة الطلبات
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // عدم التدخل في الطلبات الخارجية مثل Google Analytics
  if (url.origin !== self.location.origin) return;

  // الصفحات: تحميل أحدث نسخة من الإنترنت أولاً
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(async response => {
          if (response.ok) {
            const cache = await caches.open(CACHE);
            await cache.put('./index.html', response.clone());
          }

          return response;
        })
        .catch(async () => {
          const cached = await caches.match('./index.html');

          if (cached) return cached;

          return new Response('You are offline.', {
            status: 503,
            headers: {
              'Content-Type': 'text/plain; charset=utf-8'
            }
          });
        })
    );

    return;
  }

  // الملفات الثابتة: استخدام النسخة المحفوظة أولاً
  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;

      return fetch(request).then(async response => {
        if (response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put(request, response.clone());
        }

        return response;
      });
    })
  );
});
