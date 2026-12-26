# گزارش اصلاحات امنیتی — v66.0.0

## دامنه

بازبینی بر پایه `SECURITY-AUDIT.md` و کد موجود انجام شد. موارد بررسی‌شده شامل XSS/DOM injection، prototype pollution، JSON/backup tampering، PIN، Vault، AES-GCM/PBKDF2، IV/salt، مدیریت کلید، brute force/lock metadata، خطاهای افشاگر، CSP و Service Worker بود.

## اصلاحات انجام‌شده

### Wipe و lock metadata

- کلیدهای PIN شمارنده‌دار و خانواده lock metadata اکنون به شکل prefix/family پاک می‌شوند.
- وضعیت lock و attempts مربوط به Vault نیز در سیاست Wipe گنجانده شده است.
- حذف IndexedDB/LocalStorage با بررسی نتیجه و read-back انجام می‌شود؛ شکست حذف، موفقیت گزارش نمی‌شود.
- پیش از پاک‌سازی وضعیت Vault، sync و disable با نتیجه بررسی‌شده صورت می‌گیرد.

### Vault و رمزنگاری

- الگوریتم رمزنگاری اختصاصی ایجاد نشده است؛ مسیر موجود مبتنی بر Web Crypto API است.
- طراحی فعلی Vault/Backup از AES-GCM-256 و PBKDF2-SHA256 استفاده می‌کند؛ مسیر تولید کلید از salt تصادفی ۱۶ بایتی، IV تصادفی ۱۲ بایتی و ۳۱۰٬۰۰۰ تکرار PBKDF2 استفاده می‌کند.
- PIN صرفاً قفل رابط کاربری است و معادل کلید رمزنگاری داده نیست.
- کلید Vault در زمان lock/disable از reference فعال کنار گذاشته می‌شود و cache مربوطه پاک می‌شود.
- بازنشانی metadata پس از Wipe به شکل صریح پیاده‌سازی شده است.

**محدودیت کلیدی:** JavaScript امکان تضمین zeroization فیزیکی تمام نسخه‌های قبلی کلید/متن در heap، GC، snapshot یا کپی‌های داخلی مرورگر را نمی‌دهد. این گزارش ادعای پاک‌سازی قابل‌اثبات همه بایت‌های حافظه را ندارد.

### Backup tampering و Restore

- checksum/ساختار فایل به‌تنهایی به‌عنوان اثبات اصالت پذیرفته نمی‌شود.
- داده واردشونده باید از اعتبارسنجی schema و invariantهای روابط مالی عبور کند.
- Snapshot قبل از Restore باید واقعاً ذخیره و read-back شود؛ شکست آن باعث توقف import/restore می‌شود.
- تراکنش payment نمی‌تواند صرفاً با داشتن شناسه به یک transaction مستقل متصل شود.

### خطاها و diagnostics

- خطای Service Worker برای diagnostics ثبت می‌شود، اما متن آن sanitize و URL آن حذف می‌شود.
- خطاهای مسیرهای حساس نباید شامل PIN، داده مالی، کلید یا payload خام باشند.
- هیچ log جدیدی برای افشای secrets اضافه نشده است.

### XSS، DOM و ورودی

- اسکن استاتیک موجود در تست lint همچنان `eval`, `new Function`, `document.write` و تغییرات inline style را ممنوع می‌کند.
- تست‌های ساختاری HTML/CSP حفظ شده‌اند.
- اسکن قبلی استفاده از `innerHTML`/escape را به‌عنوان یک ریسک نیازمند بازبینی می‌شناخت؛ در این تحویل، آزمون payload پویا در مرورگر و آزمون DOM clobbering/prototype-pollution جامع اجرا نشده است. بنابراین ادعای «XSS غیرممکن» یا «تأیید کامل sanitization» مطرح نمی‌شود.

## موارد بررسی‌شده اما بدون تغییر الگوریتم

- AES-GCM و PBKDF2: primitive جدید/اختصاصی اضافه نشد؛ پارامترهای موجود در مستندات ثبت شده‌اند.
- IV: تولید تصادفی ۱۲ بایتی مسیر فعلی حفظ شده؛ native crypto vectors و uniqueness در حجم زیاد در این محیط تست نشده است.
- PIN: به‌عنوان کنترل دسترسی UI باقی می‌ماند؛ نباید به‌عنوان رمزنگاری داده تعبیر شود.
- CSP: وجود meta tag توسط lint کنترل می‌شود؛ policy نهایی باید با نیازهای deployment آزموده شود.
- Service Worker: فایل نسخه‌دار و چرخه activate اصلاح شده؛ آزمون واقعی cache poisoning، offline/update و scope هنوز لازم است.

## Dependency / Supply Chain

`package-lock.json` وجود ندارد و تولید آن در محیط حاضر timeout شد. `npm audit` با ENOLOCK قابل اجرا نبود؛ در نتیجه هیچ ادعای clean بودن dependency tree مطرح نمی‌شود. نسخه مستقیم devDependencyها pin شده‌اند، اما transitive dependencyها بدون lock قابل تضمین نیستند.

**اقدام الزامی پیش از انتشار:** در محیط registry-enabled، lockfile را تولید و review کنید، `npm ci` را اجرا کنید، سپس `npm audit --audit-level=high` و بازبینی advisoryها را انجام دهید. workflow فعلی هنوز برای نصب وابستگی‌ها از `npm install` استفاده می‌کند تا lockfile واقعی به مخزن اضافه شود.

## ارزیابی نهایی

اصلاحات مرتبط با Wipe metadata و پیوندهای دامنه‌ای مالی در Node behavior tests تأیید شده‌اند. بررسی پویا در مرورگر، تست چندمرورگری، axe، fuzzing، CSP واقعی روی host و supply-chain audit کامل نشده‌اند. وضعیت امنیتی نسخه: **Pre-release / نیازمند محیط تکمیلی**.
