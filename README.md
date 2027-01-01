# Capital Manager v68.4.0 — Pre-release

نرم‌افزار آفلاین مدیریت مالی شخصی و کسب‌وکار با HTML، CSS و JavaScript خالص؛ رابط فارسی و راست‌به‌چپ، بدون فریم‌ورک یا وابستگی زمان اجرا.

> **وضعیت انتشار:** این بسته Pre-release است، نه Production Ready. اصلاحات مالی اصلی و Wipe در تست‌های رفتاری Node تأیید شده‌اند؛ با این حال lockfile قابل‌تکرار، `npm audit`، اجرای Playwright روی IndexedDB بومی، آزمون کامل Service Worker، ماتریس مرورگر و بررسی واقعی دسترس‌پذیری هنوز در محیط دارای ابزارهای لازم باید اجرا و تأیید شوند.

## قابلیت‌های اصلی

- حساب‌ها، موجودی افتتاحیه و بازسازی مانده از دفتر تراکنش‌ها.
- درآمد، هزینه، انتقال بین‌حسابی، حذف نرم و تاریخچه فعالیت.
- اقساط و قراردادها، پرداخت جزئی/چندگانه، بدهی و مطالبات.
- اهداف پس‌انداز، بودجه ماهانه و تراکنش‌های دوره‌ای.
- سرمایه، داشبورد و گزارش‌های مالی با فیلتر تاریخ شمسی.
- خروجی CSV و HTML سازگار با Excel با محافظت در برابر Formula Injection؛ خروجی `.xls` فایل باینری `.xlsx` نیست.
- پشتیبان JSON، پشتیبان رمزگذاری‌شده، اعتبارسنجی روابط مالی و بازیابی.
- پوسته Material 3 روشن/تیره/کنتراست بالا، حالت حریم خصوصی، PIN رابط کاربری و Vault رمزگذاری داده.
- PWA و Service Worker نسخه‌دار.

## اجرای برنامه

پروژه برای اجرای معمول به build یا bundler نیاز ندارد. `index.html` نقطه ورود است. برای قابلیت PWA، Service Worker و ذخیره‌سازی قابل‌اتکا، برنامه را از `localhost` یا میزبان HTTP/HTTPS اجرا کنید؛ بازکردن مستقیم فایل محدودیت‌های مرورگر را دارد.

```bash
node tests/serve.js
# http://127.0.0.1:4173/index.html
```

## معماری و دوام داده

- در حالت عادی و در صورت پشتیبانی مرورگر، IndexedDB مخزن اصلی پایدار است و payload/revision در transaction اتمیک نوشته می‌شوند.
- حالت fallback به LocalStorage در صورت نبود IndexedDB وجود دارد؛ خطای ذخیره‌سازی باید عملیات مالی را ناموفق کند.
- در حالت Vault، داده اصلی رمزگذاری‌شده با AES-GCM ذخیره می‌شود؛ PIN فقط قفل رابط کاربری است و جایگزین رمزنگاری نیست.
- پرداخت‌های اقساط و بدهی با تراکنش دفتر کل از نظر نوع، مبلغ، تاریخ، حساب، شناسه مالک و وضعیت ابطال اعتبارسنجی می‌شوند.
- Restore قبل از جایگزینی، Snapshot خودکار را ذخیره و با read-back تأیید می‌کند. اعتبارسنجی دامنه‌ای پیش از commit انجام می‌شود و commit ذخیره‌سازی از مسیر تراکنشی/rollback موجود عبور می‌کند.
- Wipe کلیدهای امنیتی LocalStorage را به‌صورت خانواده‌ای پاک می‌کند و payload/revision و کلیدهای اضافی IndexedDB را با جایگزینی گروهی و read-back بررسی می‌کند.
- اگر مرورگر Web Locks نداشته باشد، مسیر CAS تراکنشی IndexedDB برای جلوگیری از overwrite هم‌زمان استفاده می‌شود؛ در نبود سازوکار قفل اتمیک، نوشتن مالی باید fail-closed بماند.

**توصیه نگهداری داده:** آفلاین بودن به‌تنهایی نسخه پشتیبان نیست. از فایل پشتیبان رمزگذاری‌شده به‌صورت منظم نسخه جداگانه و خارج از دستگاه نگه دارید. این برنامه را تنها نسخه داده مالی مهم خود قرار ندهید تا همه آزمون‌های انتشار Pre-release تکمیل شوند.

## امنیت

- PIN فقط UI را قفل می‌کند و داده را رمزنگاری نمی‌کند.
- Vault و پشتیبان رمزگذاری‌شده از Web Crypto API، AES-GCM-256 و PBKDF2-SHA256 استفاده می‌کنند؛ مسیر فعلی تولید کلید 600,000 تکرار، salt تصادفی 16-byte و IV تصادفی 12-byte دارد.
- فایل پشتیبان باید هم از نظر checksum/ساختار و هم از نظر invariantهای دامنه اعتبارسنجی شود؛ checksum به‌تنهایی اصالت نویسنده یا اعتبار منطقی داده را ثابت نمی‌کند.
- رمزنگاری سمت کاربر در برابر دسترسی کامل کاربر محلی دارای DevTools یا کد مخرب same-origin تضمین مطلق ایجاد نمی‌کند.
- `_headers` فقط روی میزبان‌هایی اعمال می‌شود که آن قالب را پشتیبانی می‌کنند. CSP و هدرهای HTTP نهایی باید روی میزبان انتشار نیز بررسی شوند.

## فرمان‌های کنترل کیفیت

نیازمندی تست‌های دامنه‌ای Node.js، نسخه Node 20 یا جدیدتر است.

```bash
npm run check        # syntax check بازگشتی همه .js/.mjs/.cjsها
npm run lint         # قواعد invariant داخلی
npm test             # 27 مجموعه Regression Node
npm run test:bench   # Benchmark چندمقیاسی 100 تا 100,000 تراکنش، سه اجرا در هر مقیاس
npm run test:security # npm audit (نیازمند lockfile معتبر)
npm run test:e2e     # Playwright: Chromium، Firefox و WebKit
```

### وضعیت Dependency و Lockfile

`package.json` نسخه مستقیم devDependencyها را pin کرده است، اما در این تحویل `package-lock.json` وجود ندارد. تلاش برای تولید آن در محیط حاضر به پایان نرسید؛ بنابراین lockfile ساختگی تولید نشده و ادعای اجرای `npm ci` یا `npm audit` مطرح نمی‌شود. برای تکمیل فرایند انتشار، در محیط دارای دسترسی به registry اجرا و بازبینی شود:

```bash
npm install --package-lock-only --ignore-scripts
npm ci
npm audit --audit-level=high
```

پس از commit شدن lockfile، workflow باید فقط از `npm ci` استفاده کند.

### Playwright و آزمون‌های مرورگر

`@playwright/test` و `@axe-core/playwright` در devDependencies pin شده‌اند. بعد از نصب dependencies و browser binaries:

```bash
npm install --ignore-scripts --no-fund
npx playwright install --with-deps chromium firefox webkit
npm run test:e2e
```

ماتریس موبایل نیز با `E2E_MOBILE=1 npm run test:e2e` فعال می‌شود. در این نسخه تست‌های native IndexedDB abort، Wipe واقعی، failure injection و viewportها به E2E افزوده شده‌اند؛ **این تست‌ها در محیط تهیه این ZIP اجرا نشده‌اند**.

## ساختار مهم

- `js/database.js` — schema، validation، commit/rollback، revision، lock و storage health.
- `js/storage-idb.js` — مخزن IndexedDB و transaction اتمیک payload/revision.
- `js/calculations.js` — تاریخ شمسی، فرمت و محاسبات امن مالی.
- `js/accounts.js`, `transactions.js`, `installments.js`, `debts.js`, `capital.js`, `reports.js`, `dashboard.js` — دامنه مالی و گزارش‌ها.
- `js/views.js`, `js/actions.js`, `js/ui.js`, `js/app.js`, `js/boot.js` — UI، actionها و راه‌اندازی.
- `css/material3.css` — سیستم توکن Material 3 و پوسته‌ها؛ `docs/DESIGN-SYSTEM-M3.md` مرجع طراحی است. در این بسته، فونت Vazirmatn همراه بسته (پوشه fonts) توزیع می‌شود.
- `js/backup.js` — خروجی، رمزنگاری و بازیابی پشتیبان.
- `tests/` — تست‌های رگرسیون، اسکن syntax و benchmark؛ `tests/e2e/` — آزمون‌های Playwright.
- `REMEDIATION-*.md`, `*_REMEDIATION.md`, `*_VALIDATION.md`, `*_REPORT.md` — گزارش‌های اصلاح نسخه 66.0.0.

## نسخه و وضعیت تأیید

- نسخه برنامه: `68.4.0`.
- نسخه Cache Service Worker: `v68.4.0`.
- تست‌های اجراشده در محیط Node 22.16: Syntax Check بازگشتی، Lint داخلی، 27/27 مجموعه تست Node و Benchmark چندمقیاسی 100 تا 100,000.
- تست native browser، Playwright/axe، Firefox/WebKit، screen reader، quota واقعی، Service Worker lifecycle و Security Composition Analysis در این محیط تأیید نشدند.
- این نسخه به‌صورت Pre-release بسته‌بندی شده است؛ این تصمیم به معنی وجود باگ قطعی High در منطق مالی نیست، بلکه بیانگر محدودیت‌های اثبات محیطی و supply-chain است.

## هدرهای امنیتی در سرورهای مختلف

فایل `_headers` به‌صورت پیش‌فرض برای **Netlify / Cloudflare Pages** تنظیم شده است. اگر پروژه را روی سرورهای دیگر مستقر می‌کنید، معادل زیر را اعمال کنید:

### Nginx
```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'" always;
```

### Apache (`.htaccess`)
```apache
Header always set X-Content-Type-Options "nosniff"
Header always set X-Frame-Options "DENY"
Header always set Referrer-Policy "strict-origin-when-cross-origin"
Header always set Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()"
Header always set Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'"
```

## امکانات تازه (67.9 تا 67.15)

- `Ctrl+K` جستجو و دستورهای سریع، `?` راهنمای میانبرها.
- زبانه‌های تنظیمات، اندازه متن، ذخیره مستقیم پشتیبان.
- پیش‌نمایش اقساط.
