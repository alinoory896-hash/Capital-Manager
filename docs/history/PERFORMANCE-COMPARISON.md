# گزارش Benchmark چندمقیاسی — v66.0.0

## روش اندازه‌گیری

`tests/bench-multiscale.js` با dataset seedدار برای 100، 1,000، 5,000، 10,000، 20,000، 50,000 و 100,000 تراکنش اجرا شده است. هر مقیاس سه بار اجرا می‌شود و median و p95 گزارش می‌شوند. اندازه‌گیری‌ها شامل load+commit، strict validation، cold/cached balance، search، filter، sort، P&L، تولید markup نمودار، dashboard stats، heap و RSS است.

> این benchmark در Node.js 22.16.0 اجرا شده است. storage mode برابر `ls` است؛ یعنی LocalStorage harness/mock، نه موتور native IndexedDB. render markup اندازه‌گیری شده است، نه paint/layout واقعی DOM یا GPU. زمان‌ها synthetic و machine-dependent هستند.

## Median زمان (میلی‌ثانیه)

| تعداد تراکنش | Load+Commit | Strict Validate | Balance سرد | Search | Filter | Sort | P&L | Chart markup | Dashboard |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 100 | 2.21 | 0.63 | 0.05 | 1.24 | 0.01 | 0.03 | 0.09 | 0.56 | 0.23 |
| 1,000 | 11.81 | 3.68 | 0.47 | 7.19 | 0.05 | 0.18 | 0.67 | 2.17 | 1.39 |
| 5,000 | 152.55 | 14.95 | 0.78 | 29.86 | 0.21 | 0.92 | 2.46 | 7.28 | 6.13 |
| 10,000 | 282.16 | 33.08 | 0.85 | 49.93 | 0.52 | 3.43 | 5.67 | 10.99 | 9.09 |
| 20,000 | 556.83 | 55.48 | 1.82 | 76.43 | 0.87 | 5.06 | 10.92 | 20.15 | 13.13 |
| 50,000 | 1,443.79 | 138.52 | 9.34 | 204.17 | 1.81 | 19.74 | 43.04 | 43.75 | 41.98 |
| 100,000 | 3,519.49 | 297.70 | 16.27 | 414.80 | 3.69 | 39.91 | 95.06 | 93.04 | 70.51 |

## حافظه و storage estimate

| تراکنش | Heap MB (median) | RSS MB (median) | LocalStorage estimate MB |
|---:|---:|---:|---:|
| 100 | 5.00 | 30.39 | 0.04 |
| 1,000 | 5.88 | 44.60 | 0.37 |
| 5,000 | 7.37 | 86.17 | 0.12 |
| 10,000 | 9.61 | 105.18 | 0.23 |
| 20,000 | 13.73 | 131.59 | 0.46 |
| 50,000 | 25.35 | 235.53 | 1.14 |
| 100,000 | 45.84 | 407.80 | 2.27 |

تخمین storage به فشرده‌سازی/ساختار dataset harness وابسته است؛ مقادیر آن را با اندازه واقعی IndexedDB کاربر یکی نگیرید.

## نقطه 100K — p95

| سنجه | p95 ms یا MB |
|---|---:|
| Load+Commit | 3,674.83 ms |
| Strict validation | 478.17 ms |
| Balance سرد | 24.28 ms |
| Balance cached | 0.09 ms |
| Search | 421.09 ms |
| Filter | 6.21 ms |
| Sort | 41.74 ms |
| P&L | 96.50 ms |
| Chart markup | 119.75 ms |
| Dashboard | 73.98 ms |
| Heap | 45.84 MB |
| RSS | 413.74 MB |

## صحت مالی و نتیجه

در تمام هفت اندازه:
- `validationErrors = 0`
- `balancesAreSafeIntegers = true`
- تعداد مرتب‌سازی‌شده با اندازه ورودی برابر بوده است.

Cached balance پس از warm-up بسیار ارزان‌تر از cold calculation است. هزینه load+commit و search با اندازه داده رشد محسوسی دارد؛ در 100K load+commit median حدود 3.52 ثانیه و search median حدود 415 میلی‌ثانیه است. بنابراین برای datasetهای خیلی بزرگ، profiling و بهینه‌سازی browser-native همچنان توصیه می‌شود.

## مقایسه با Benchmark قبلی

Benchmark قدیمی فقط 20K را اجرا می‌کرد و معیارهای متفاوتی داشت. یک اجرای قدیمی روی سورس پیش از اصلاحات عدد load/validate و گزارش متفاوتی داشت؛ این عدد مستقیماً با سنجش جدید قابل‌مقایسه نیست، چون dataset، عملیات، تکرار و نحوه جداسازی validation فرق دارد. در این گزارش ادعای درصد بهبود نسبت به آن داده نمی‌شود.

## محدودیت

برای Release رسمی باید benchmark با IndexedDB واقعی در Chromium/Firefox/WebKit، memory profiler مرورگر، DOM rendering و deviceهای موبایل اجرا و نتایج به همین گزارش افزوده شود.
