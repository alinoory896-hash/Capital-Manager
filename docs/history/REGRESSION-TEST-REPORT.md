# گزارش Regression Test — v66.0.0

## محیط تست

- Node.js: `v22.16.0`
- npm: `10.9.2`
- سیستم اجرا: محیط لینوکسی sandbox
- تست‌ها روی داده‌های mock/seeded اجرا شدند؛ دیتابیس واقعی کاربر درگیر نبود.

## خلاصه نتایج اجراشده

| فرمان/مجموعه | نتیجه | توضیح |
|---|---|---|
| `npm run check` | **PASS** | 63 فایل اجرایی `.js/.mjs/.cjs`، پیمایش recursive |
| `npm run lint` | **PASS** | 16 invariant داخلی |
| `npm test` | **PASS** | 26/26 suite |
| P25 | **PASS** | 18/18 hardening test |
| P26 | **PASS** | 8/8 wipe regression checks ساختاری/کمکی |
| P27 | **PASS** | 12/12 رفتار Wipe و پیوندهای مالی |
| P24 | **PASS** | 10/10 بررسی Material 3 ساختاری |
| `npm run test:bench` | **PASS** | 7 مقیاس، سه تکرار در هر مقیاس، validationErrors=0 و safe integer balance |
| `npm run test:security` | **NOT RUN** | نبود Lockfile؛ npm audit با ENOLOCK متوقف شد |
| `npm run test:e2e` | **NOT RUN** | Playwright dependency/browser runtime اجرا نشد |
| axe/WCAG dynamic | **NOT RUN** | آزمون پویا در مرورگر اجرا نشد |

## فهرست suiteهای Node که در `npm test` اجرا شدند

1. `run-tests.js`
2. `p2-tests.js`
3. `p4-regression.js`
4. `p5-audit-fixes.js`
5. `p6-ui-ux.js`
6. `p7-final-audit.js`
7. `p8-features.js`
8. `p9-v25-audit.js`
9. `p10-idb-storage.js`
10. `p11-fixes.js`
11. `p12-v41-audit.js`
12. `p13-v55-audit.js`
13. `p14-v56-audit.js`
14. `p15-v59-audit.js`
15. `p16-v60-esm-idb.js`
16. `p17-v61-audit.js`
17. `p18-v62-audit.js`
18. `p19-v63-audit.js`
19. `p20-v64-tags.js`
20. `p21-v65-audit.js`
21. `p22-v66-hardening.js`
22. `p23-idb-transaction.js`
23. `p24-material3.js`
24. `p25-v652-hardening.js`
25. `p26-wipe-regression.js`
26. `p27-remediation-regression.js`

## دامنه P27

۱۲ تست رفتاری جدید موارد زیر را اجرا کردند: Wipe با خواندن وضعیت ذخیره‌شده، remove=false، شکست تراکنش IndexedDB، Vault active sync، metadata دوطرفه installment/debt، رد transaction هم‌مبلغ اما نامرتبط، رد cashTx جعلی، invariant بیش‌پرداخت، و سازگاری legacy پیش از schema v3.

## آزمون‌های E2E نوشته‌شده اما اجرا‌نشده

`tests/e2e/app.spec.js` شامل تست native IndexedDB transaction abort، Wipe با IndexedDB واقعی، failure injection برای جلوگیری از false-success و بررسی overflow در viewportهای 320 تا 1920 پیکسل است. پروژه‌های Chromium، Firefox و WebKit در config تعریف شده‌اند. این موارد **در نتایج PASS شمرده نشده‌اند**.

## دلیل اجرای‌نشدن

- `@playwright/test` در محیط حاضر نصب نبود؛ registry/cache آماده‌ای برای نصب قابل اتکا در دسترس نبود.
- اجرای headless Chromium در محدودیت زمانی این sandbox timeout شد.
- `package-lock.json` وجود نداشت؛ تولید آن timeout و `npm audit` با ENOLOCK متوقف شد.

## نتیجه

مجموعه تست‌های دامنه‌ای Node و regressionهای جدید سبز هستند، اما این گزارش جایگزین تأیید Browser E2E، native IndexedDB، PWA lifecycle، axe و security audit supply-chain نیست. وضعیت Release همچنان **Pre-release** است.
