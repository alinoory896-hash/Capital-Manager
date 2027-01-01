# گزارش اصلاحات و ارتقای ممیزی جامع — Capital Manager v67.7.1

این سند خلاصه تمام باگ‌های برطرف‌شده، قابلیت‌های اضافه‌شده، بهبودهای عملکردی و موارد نیازمند اقدام در محیط توسعه/استقرار را ثبت می‌کند.

## ۱. باگ‌ها و آسیب‌پذیری‌های برطرف‌شده

- **B-01 (`js/storage-idb.js`)**: استخراج نسخه (`rev`) از payloadهای رشته‌ای JSON در `putWithRev()` تا کنترل نسخه فقط متکی به کلید `:rev` نباشد.
- **B-02 (`js/vault.js`)**: حذف `.catch(() => {})` روی آینه IndexedDB؛ ثبت خطا در `recordError` و افزودن `Vault.lastMirrorError()`.
- **B-03 (`js/vault.js`)**: انتقال تست رفت‌وبرگشت `unpack(packed) === text` به پارامتر اختیاری `verify = false`. بنچمارک واقعی روی `703.7 KB` (۶٬۰۰۰ تراکنش): **`81.54 ms`** در برابر **`98.22 ms`** (**`17.0%` سریع‌تر**، خروجی یکسان `33.2 KB`).
- **B-05 (`js/boot.js`)**: فعال‌سازی سراسری میان‌بر `Ctrl+K` / `Cmd+K` و حذف شنونده تکراری در انتهای فایل.
- **B-06 (`js/backup.js`)**: محافظت `DB.commitWithLock` در `exportEncryptedJSON()` با `try/catch` مشابه `exportJSON()`.
- **B-07 (`js/backup.js`)**: اعمال سقف بایتی `MAX_IMPORT_BYTES` (۵۰MB) روی `preReadText` در `importJSON()`.
- **B-08 (`js/vault.js`)**: پشتیبانی از فرمت `E2:` با `additionalData` (AAD) در `Vault.open()` همراه با حفظ سازگاری عقب‌رو برای `E1:`.
- **B-09 (`js/app.js`)**: یکپارچه‌سازی backoff نمایی قفل پین در `recordPinFailure()` و `clearPinFailures()` برای هر دو مسیر `showLockScreen()` و `askOldPin()`.
- **B-10 (`js/app.js`)**: فراخوانی `syncSearchClear()` پس از خالی‌کردن ورودی جستجو در `go()`.
- **B-11 (`js/app.js`)**: استفاده از `history.replaceState` در `popstate` پس از بستن مودال برای جلوگیری از ورودی تکراری تاریخچه.
- **B-12 (`js/app.js`, `js/boot.js`)**: ذخیره و بازیابی خودکار پیش‌نویس فرم‌ها در `sessionStorage` هنگام قفل بیکاری (زمانی که Vault فعال نیست).
- **B-13 (`js/search.js`)**: بازنویسی ماژولار با ایندکس کش‌شده بر اساس `DB.getCacheEpoch()`، متد `clearCache()` و محاسبه یک‌باره `Accounts.balance(a)`.
- **B-14 (`css/style.css`)**: پاک‌سازی قواعد تکراری `:focus-visible` و قواعد متداخل `[aria-invalid="true"]`.
- **B-15 & B-19 (`index.html`)**: افزودن `preload` برای فونت‌های `Vazirmatn-Regular.woff2` و `Vazirmatn-Bold.woff2`، ویژگی `type="search"` روی `#search` و همگام‌سازی `<title>` با `manifest.json`.
- **B-16 (`js/boot.js`)**: حذف فراخوانی تکراری `applyTheme(getTheme())` داخل `render()`.
- **B-17 (`js/calculations.js`)**: گارد `Number.isFinite` در `Calc.fmt()` برای نمایش ایمن `NaN` / `Infinity` به شکل `'—'`.
- **B-18 (`scripts/sync-version.js`, `.github/workflows/ci.yml`)**: ایجاد اسکریپت `npm run sync-version` و حذف کامنت قدیمی `package-lock.json` از CI.
- **B-20 (`README.md`)**: مستندسازی معادل هدرهای امنیتی `_headers` برای Nginx و Apache.

## ۲. قابلیت‌ها و زیرساخت‌های جدید

- **بیلد تولید بدون وابستگی خارجی (`scripts/build.js`, `npm run build`)**: ادغام ۲۵ فایل JS و ۳ فایل CSS در دو باندل دارای content-hash در پوشه `dist/` (کاهش از ۲۸ درخواست اولیه به ۲ درخواست).
- **بازگردانی سریع تراکنش ابطال‌شده (Undo Toast)**: متد `Tx.unvoid(id)` (`js/transactions.js`) همراه با `UI.toastAction()` (`js/ui.js`) و اتصال به `void-tx` (`js/actions.js`).
- **بودجه‌بندی ماهانه دسته‌های هزینه (`Budgets`)**: افزودن ماژول `Budgets` (`js/categories.js`)، اعتبارسنجی `settings.budgets` (`js/database.js`)، فرم مدیریت در تنظیمات و کارت خلاصه وضعیت روی داشبورد (`js/views.js`, `js/actions.js`, `css/style.css`).

## ۳. موارد نیازمند اقدام در محیط توسعه شما

1. قرار دادن فایل‌های `Vazirmatn-Medium.woff2` (وزن ۵۰۰) و `Vazirmatn-SemiBold.woff2` (وزن ۶۰۰) در پوشه `fonts/` و معرفی در `css/fonts.css`.
2. اجرای تست‌های E2E روی موتورهای Chromium، Firefox و WebKit پس از نصب وابستگی‌ها:
   ```bash
   npm ci && npx playwright install --with-deps chromium firefox webkit && npm run test:e2e
   ```
3. بررسی و استقرار محتوای پوشه `dist/` روی سرور همراه با هدرهای امنیتی Nginx/Apache/Netlify.
