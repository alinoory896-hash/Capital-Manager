# رجیستر تعیین‌تکلیف BUGهای ممیزی — v66.0.0

وضعیت‌ها مطابق واژگان الزامی پروژه‌اند. «تأییدشده» فقط به تستی اشاره دارد که واقعاً در محیط حاضر اجرا شده است؛ تست E2E تعریف‌شده اما اجرا‌نشده، PASS محسوب نمی‌شود.

| شناسه | شدت | وضعیت نهایی | اصلاح و علت ریشه‌ای | شواهد تست |
|---|---|---|---|---|
| BUG-001 | High | **FIXED BUT NOT FULLY VERIFIED** | قرارداد boolean حذف IndexedDB اکنون در مسیر Wipe بررسی می‌شود؛ حذف کلیدهای حساس گروهی/تراکنشی است و پس از حذف، فهرست کلیدها و payload/revision با read-back کنترل می‌شوند. علت اصلی، نادیده‌گرفتن `false` و نبود read-back بود. | P27-01 تا P27-04؛ سناریوی native IndexedDB نیز در `tests/e2e/app.spec.js` نوشته شده اما اجرا نشده است. |
| BUG-002 | Medium | **FIXED & VERIFIED** | Wipe به‌جای حذف یک نام کلید، خانواده `capital-manager-pin-*` و متادیتای PIN مرتبط را enumerate و حذف می‌کند. | P27-01؛ کلید PIN و suffixهای شمارنده/قفل در harness حذف و read-back شده‌اند. |
| BUG-003 | Low/Medium | **FIXED & VERIFIED** | کلیدهای خانواده `capital-manager-vault-lock*` در سیاست Wipe وارد شده‌اند؛ پیش از حذف وضعیت Vault، sync/disable با نتیجه بررسی‌شده انجام می‌شود. | P27-01 و P27-04. |
| BUG-004 | High | **FIXED & VERIFIED** | پیوند دوطرفه Payment↔Transaction برای قسط اضافه شده است: قرارداد/قسط، حساب، نوع جهت‌دار، مبلغ، تاریخ، وضعیت، شناسه مالک و گروه پرداخت کنترل می‌شوند. `voidPay` تراکنش نامرتبط را باطل نمی‌کند. علت ریشه‌ای، بررسی صرف وجود `txId` بود. | P27-05 و P27-06؛ ۲۶ مجموعه Node نیز PASS. |
| BUG-005 | High | **FIXED & VERIFIED** | پرداخت بدهی باید تراکنش متعلق به همان پرداخت/بدهی با نوع و جهت صحیح، مبلغ، تاریخ، حساب و metadata متناظر داشته باشد؛ ابطال پیش از تغییر دفتر کل همین شرایط را کنترل می‌کند. | P27-07 و P27-08. |
| BUG-006 | High | **FIXED & VERIFIED** | `cashTxId` باید به تراکنش اصل همان بدهی اشاره کند و `debtOf`, `debtKind`, نوع، مبلغ و حساب سازگار باشند. ویرایش/حذف تنها همان تراکنش متعلق را تغییر می‌دهد. | P27-09 و P27-11. |
| BUG-007 | High | **FIXED & VERIFIED** | مجموع پرداخت‌های فعال بدهی در validator با اصل بدهی مقایسه می‌شود؛ پرداخت بیش از اصل رد می‌شود و `Debts.rem` مانده منفی را به‌عنوان وضعیت معتبر نمی‌پذیرد. | P27-10؛ سناریوهای کم‌تر، برابر، بیش‌تر و invariant مانده در harness. |
| BUG-008 | Medium | **FIXED BUT NOT FULLY VERIFIED** | `Backup.importJSON` مقدار بازگشتی `DB.saveAutoSnapshot` را الزاماً بررسی می‌کند؛ snapshot قبل از Restore نوشته و read-back می‌شود و شکست مانع ورود به مسیر بازیابی است. | P25، ۱۸ تست PASS؛ خطاهای storage بومی مرورگر و quota واقعی اجرا نشده‌اند. |
| BUG-009 | Medium | **REQUIRES ENVIRONMENT** | نسخه مستقیم devDependencyها در `package.json` pin است و CI شامل مرحله audit شده، اما Lockfile تولید/ثبت نشده است. npm install برای تولید lock در این محیط timeout شد و npm audit با ENOLOCK قابل اجرا نبود. | `npm audit` در محیط حاضر اجرا نشد؛ هیچ lockfile ساختگی تولید نشده است. |
| BUG-010 | Low | **FIXED & VERIFIED** | `tests/check-syntax.js` اکنون بازگشتی است و فایل‌های `.js`, `.mjs`, `.cjs` را در تمام زیرشاخه‌ها بررسی می‌کند. علت اصلی، پیمایش سطحی و حذف MJSها بود. | `npm run check`: 63 فایل بررسی شد، `SYNTAX_OK`. |
| BUG-011 | Medium | **FIXED & VERIFIED** | تست رفتاری P27 تابع Wipe را در harness قابل‌کنترل اجرا می‌کند و success, false, failure و read-back را می‌سنجد؛ تست ساختاری قبلی حذف نشده است. | `npm test`: 26/26 suite؛ P27: 12/12. |
| BUG-012 | Low/Medium | **FIXED BUT NOT FULLY VERIFIED** | Benchmark تکرارپذیر با dataset seedدار در هفت مقیاس 100، 1K، 5K، 10K، 20K، 50K و 100K و سه اجرا برای هر مقیاس اضافه شده است؛ زمان، median/p95، heap/RSS و storage estimate گزارش می‌شود. | `npm run test:bench` موفق؛ اعداد Node و LocalStorage mock هستند، نه IndexedDB/DOM واقعی مرورگر. |
| BUG-013 | Low | **FIXED & VERIFIED** | README و CHANGELOG با نسخه 66.0.0 و وضعیت Pre-release هماهنگ شده‌اند؛ تعداد suite به 26 تصحیح شده است. | خروجی `npm test` تعداد 26 مجموعه را گزارش می‌کند؛ `package.json` نسخه 66.0.0. |
| BUG-014 | Low | **FIXED BUT NOT FULLY VERIFIED** | خطای registration سرویس‌ورکر به diagnostics می‌رود؛ متن خطا sanitize می‌شود و URL حذف/جایگزین می‌گردد تا داده حساس یا URL کامل در لاگ قرار نگیرد. | Syntax، lint و suiteها PASS؛ registration failure واقعی در مرورگر تزریق نشده است. |
| BUG-015 | Low/Medium | **FIXED BUT NOT FULLY VERIFIED** | `activate` کش‌های قدیمی را حذف و `clients.claim()` را await می‌کند؛ نسخه cache به v66.0.0 ارتقا یافته است. | تست P2 با mock چرخه claim را بررسی می‌کند؛ lifecycle واقعی install/update/offline اجرا نشده است. |
| BUG-016 | Medium | **REQUIRES ENVIRONMENT** | تست‌های native IDB (abort و حفظ commit قبلی، Wipe با IndexedDB واقعی و failure injection) به Playwright اضافه شده‌اند؛ اما چون Playwright/browser runtime در این محیط قابل اجرا نبود، مسئله تفاوت شبیه‌ساز و موتور native هنوز اثباتاً بسته نشده است. | `tests/e2e/app.spec.js` نوشته شده؛ E2E اجرا نشده است. |
| BUG-017 | Medium | **FIXED BUT NOT FULLY VERIFIED** | پروژه‌های Chromium، Firefox و WebKit در Playwright config اضافه شده‌اند؛ پروفایل Pixel 7 و iPhone 13 به‌صورت opt-in با `E2E_MOBILE=1` اضافه شده‌اند. | پیکربندی و Syntax بررسی شده؛ مرورگرها اجرا نشده‌اند. |
| BUG-018 | Medium | **PARTIALLY FIXED** | Syntax Check اکنون شاخه `js/esm` را هم پوشش می‌دهد و README آن را شاخه dormant معرفی می‌کند. مهاجرت کامل یا حذف آن انجام نشد تا بدون آزمون parity و تصمیم معماری، ریسک تغییر مسیر تولیدی ایجاد نشود. | 63 فایل Syntax check شدند؛ مسیر ورود تولیدی همچنان IIFE/Global است و parity کامل اثبات نشده است. |

## فایل‌های کلیدی تغییرکرده

- `js/actions.js`, `js/storage-idb.js`: Wipe، قرارداد بازگشت حذف، enumerate، حذف گروهی و read-back.
- `js/database.js`: validator مالی مرکزی، روابط دوطرفه، مجموع پرداخت، snapshot read-back و sync قابل‌اعتماد.
- `js/installments.js`, `js/debts.js`: metadata مالکیت و کنترل پیش از ابطال/ویرایش/حذف.
- `js/backup.js`: الزام موفقیت snapshot پیش از import/restore.
- `js/boot.js`, `sw.js`: diagnostics امن و claim چرخه فعال‌سازی.
- `package.json`, `.github/workflows/ci.yml`, `playwright.config.js`: نسخه، فرمان‌ها و ماتریس مرورگر.
- `tests/check-syntax.js`, `tests/bench-multiscale.js`, `tests/p27-remediation-regression.js`, `tests/e2e/app.spec.js`: پوشش تست و ابزار اندازه‌گیری.
- `README.md`, `CHANGELOG.md` و ۱۰ گزارش اصلاح.

## نکته درباره وضعیت «FIXED & VERIFIED»

این وضعیت به معنی PASS شدن تست دامنه‌ای Node مربوط است و **به معنی تست بومی مرورگر نیست**. برای BUG-004 تا BUG-007 تست‌های رفتار و تمامیت دامنه‌ای اجرا شده‌اند؛ تأیید اجرای native IDB، چندتب و E2E همچنان شرط انتشار رسمی است.
