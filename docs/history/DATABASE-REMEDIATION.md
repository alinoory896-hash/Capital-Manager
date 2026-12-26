# گزارش اصلاح دیتابیس و ذخیره‌سازی — v66.0.0

## Wipe

1. عملیات با guardهای موجود DB/Vault و تأیید دو مرحله‌ای شروع می‌شود.
2. اگر Vault فعال است، ابتدا sync/disable انجام و نتیجه بررسی می‌شود.
3. DB خالی جایگزین و خالی بودن مجموعه‌های مالی کنترل می‌شود.
4. کلیدهای حساس LocalStorage با سیاست خانواده‌ای حذف می‌شوند: PIN attempts/lock، Vault lock/attempts، snapshot/backup، metadata فساد/قرنطینه و کلیدهای حساس مرتبط. ترجیحات theme/privacy حفظ می‌شوند.
5. حذف کلیدهای IndexedDB به‌صورت گروهی/تراکنشی انجام می‌شود؛ کلیدهای اضافی و orphan نیز پاک می‌شوند.
6. read-back از key list، payload و revision برای اثبات وضعیت جدید انجام می‌شود.
7. success toast تنها بعد از تأیید مرحله‌ها صادر می‌شود.

اگر `remove()` مقدار false بدهد یا transaction reject/abort شود، عملیات شکست تلقی می‌شود. تست P27 این مسیرها را با harness تزریق خطا آزمایش کرده است.

**مرز اتمیک بودن:** IndexedDB transaction می‌تواند عملیات کلیدهای همان object store را اتمیک کند؛ LocalStorage بخشی از همان تراکنش نیست. در خطای میان این دو storage، ممکن است Wipe جزئی باشد ولی نباید موفقیت کامل اعلام شود. تضمین اتمیک cross-store ارائه نمی‌شود.

## Snapshot و Restore

- `DB.saveAutoSnapshot()` اکنون نتیجه موفقیت/شکست برمی‌گرداند.
- write و read-back snapshot در storage انتخابی کنترل می‌شود.
- `Backup.importJSON` باید `true` دریافت کند؛ `false` یا exception مانع شروع Restore است.
- داده واردشونده قبل از commit از مسیر schema/domain validation عبور می‌کند.
- ارتباط‌های قسط/بدهی/اصل بدهی و duplicate IDs بررسی می‌شوند.
- جایگزینی همچنان از مسیر transaction/rollback موجود database استفاده می‌کند.

**محدودیت:** staging database مجزا و atomic database-name swap اجرا نشده است. الگوی جاری snapshot تأییدشده + validation + transactional replace/rollback است. native transaction abort/quota و شکست rollback در این محیط قابل اجرای بومی نبودند.

## Revision، migration و هم‌زمانی

- sync to IDB فقط پس از read-back موفقیت اعلام می‌کند.
- payload/revision در بررسی نهایی با هم کنترل می‌شوند.
- migration legacy paymentهای بی‌پیوند را به‌صورت برچسب‌دار حفظ می‌کند.
- مسیرهای قفل/commit موجود حفظ شده‌اند؛ در صورت عدم وجود قفل مرورگر، سیستم باید از مسیر CAS و قواعد fail-closed موجود استفاده کند.
- سناریوی واقعی multi-tab و Web Locks در مرورگر تست نشده است.

## تست‌ها

- P27: Wipe موفق، حذف metadata، failure injection، false return و read-back (۱۲ تست).
- P25: hardening و snapshot failure/restore stop (۱۸ تست).
- P23/P10: تست‌های storage و transaction قبلی در مجموعه کامل اجرا شده‌اند.
- تمام suiteهای Node: 26/26 PASS.
- Native IndexedDB E2E: به `tests/e2e/app.spec.js` اضافه شده اما در این محیط اجرا نشده است.

## نگهداری داده واقعی

هیچ داده کاربر برای اجرای این اصلاحات پاک یا تغییر داده نشد. اجرای Release بر دیتابیس‌های واقعی باید با backup خارج از دستگاه، migration روی clone و بررسی invariants قبل از rollout انجام شود.
