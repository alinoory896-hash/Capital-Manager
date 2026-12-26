# Release Changelog — Capital Manager

## v66.0.0 — Pre-release

### اصلاحات مالی و داده
- اعتبارسنجی دوطرفه پرداخت اقساط و تراکنش‌های دفتر کل.
- اعتبارسنجی دوطرفه پرداخت بدهی/مطالبات با تراکنش متعلق به همان پرداخت.
- اعتبارسنجی `cashTxId` و جلوگیری از mutate شدن تراکنش نامرتبط در update/remove بدهی.
- invariant مجموع پرداخت فعال بدهی و جلوگیری از overpayment/negative balance.
- حفظ داده legacy قبل از schema v3 با نشان صریح `legacyUnlinked`، بدون حدس یا ساخت transaction جعلی.
- Snapshot پیش از Restore باید write و read-back موفق داشته باشد.

### پاک‌سازی و امنیت
- Wipe کلیدهای PIN/Vault/Snapshot/lock را به‌صورت خانواده‌ای پاک می‌کند.
- بررسی return value حذف، گروه‌بندی عملیات IndexedDB و read-back نهایی.
- عدم نمایش پیام موفقیت قبل از تأیید کامل مراحل.
- ثبت diagnostics خطای Service Worker با حذف URL و sanitize متن خطا.
- Service Worker در activate کلاینت‌ها را claim می‌کند؛ cache به v66.0.0 تغییر کرده است.

### کیفیت و آزمون
- Syntax Check بازگشتی برای `.js`, `.mjs`, `.cjs`.
- تست رفتاری `P27` با ۱۲ سناریو.
- Benchmark چندمقیاسی از 100 تا 100,000 تراکنش، سه اجرای هر اندازه.
- پیکربندی Playwright برای Chromium، Firefox، WebKit و پروفایل‌های اختیاری Pixel 7/iPhone 13.
- تست E2E برای native IndexedDB، Wipe و responsive اضافه شد؛ در این محیط اجرا نشده است.
- README نسخه/قابلیت‌ها/محدودیت‌های Release هماهنگ شد.

### بسته‌بندی دارایی‌ها
- فایل‌های باینری فونت محلی در ZIP تحویلی قرار نگرفته‌اند؛ CSS از فونت سیستم/مرورگر fallback می‌گیرد و مسیرهای فونت از فهرست precache حذف شده‌اند.

### وضعیت تحویل

Pre-release. Lockfile قابل‌تکرار، npm audit، اجرای Playwright/native IndexedDB، lifecycle واقعی PWA و بررسی accessibility پویا هنوز نیازمند محیط تکمیلی‌اند.
