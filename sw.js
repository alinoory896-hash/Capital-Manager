/* Service Worker نسخه‌دار v68.0.1: HTML و دارایی‌ها cache-first از همان نسخه */
const CACHE_PREFIX = 'capital-manager-';
const CACHE = CACHE_PREFIX + 'v68.4.0';
const ASSETS = [
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
  './css/style.css',
  './css/material3.css',
  './css/fonts.css',
  './fonts/Vazirmatn-Variable.woff2',
  './js/calculations.js',
  './js/storage-idb.js',
  './js/vault.js',
  './js/database.js',
  './js/accounts.js',
  './js/transactions.js',
  './js/installments.js',
  './js/debts.js',
  './js/capital.js',
  './js/savings.js',
  './js/reports.js',
  './js/calendar.js',
  './js/notifications.js',
  './js/categories.js',
  './js/search.js',
  './js/charts.js',
  './js/dashboard.js',
  './js/backup.js',
  './js/ui.js',
  './js/app.js',
  './js/views.js',
  './js/actions.js',
  './js/boot.js',
  './js/polish.js',
  './js/pull-refresh.js'
];

self.addEventListener('install', event => {
  // اگر حتی یک دارایی ضروری cache نشود، نصب جدید fail می‌شود و نسخه فعال حفظ می‌ماند.
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(typeof Request === 'function' ? ASSETS.map(u => new Request(u, { cache: 'reload' })) : ASSETS)));
});

self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  // حذف cacheهای قدیمی و claim برای کنترل فوری تب‌های موجود پس از فعال‌شدن نسخه جدید.
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || (request.headers && request.headers.has('range'))) return;

  if (request.mode === 'navigate') {
    // پوسته و دارایی‌ها از cache همان نسخه می‌آیند تا HTML جدید هرگز با JS قدیمی اجرا نشود.
    // نسخه تازه با تغییر CACHE نصب می‌شود و کاربر با بنر «نسخه جدید» آن را فعال می‌کند.
    const shell = new URL('./index.html', self.location.href);
    const isShell = url.pathname === shell.pathname || url.pathname === new URL('./', shell).pathname;
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = isShell ? await cache.match(shell.href) || await cache.match(request) : null;
      if (cached) return cached;
      try { return await fetch(request); }
      catch (_) {
        return await cache.match(shell.href) || new Response('برای اجرای آفلاین، ابتدا برنامه را یک بار در حالت آنلاین باز کنید.', {
          status: 503, statusText: 'Offline', headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })());
    return;
  }

  // دارایی‌های ثابت: cache همان نسخه، تا فایل‌های دو نسخه با هم ترکیب نشوند.
  if (url.search || !/\.(?:css|js|woff2|json|svg|png)$/i.test(url.pathname)) return;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request)).then(cached => cached || fetch(request)));
});
