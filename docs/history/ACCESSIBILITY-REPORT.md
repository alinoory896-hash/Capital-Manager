# گزارش UI، Responsive و Accessibility — v66.0.0

## کارهای انجام‌شده

- توکن‌های Material 3 و پوسته‌های روشن/تیره/کنتراست بالا در ساختار موجود حفظ و بررسی شدند.
- تست ساختاری Material 3 در P24 حفظ شده و **10/10** مورد آن در تست Node اجرا و PASS شده است.
- قواعد lint برای وجود `thead` در tableها، `type` صریح برای buttonها، CSS token blockهای یکتا و توازن braceها PASS هستند.
- README ساختار طراحی را به `css/material3.css` و `docs/DESIGN-SYSTEM-M3.md` پیوند می‌دهد.
- هیچ فرم، صفحه، دکمه، Modal، نمودار یا قابلیت موجود به‌منظور ساده‌سازی حذف نشده است.
- تست Playwright برای عرض‌های 320، 360، 375، 390، 414، 480، 768، 1024، 1280، 1440 و 1920 پیکسل اضافه شده است.

## مواردی که هنوز تأیید واقعی ندارند

Playwright در این محیط اجرا نشده؛ بنابراین موارد زیر از نظر رفتاری/دیداری تأیید نشده‌اند:

- overflow افقی، clipping و هم‌پوشانی در هر viewport؛
- modal/menus و نواحی scrollable در دستگاه واقعی؛
- keyboard-only navigation و focus trap/restore؛
- screen reader و landmark/label announcement؛
- contrast واقعی در تمام stateها و پوسته‌ها؛
- touch target و zoom در موبایل؛
- RTL/LTR در متن و ورودی‌های مختلط؛
- reduced motion و انیمیشن‌ها؛
- axe/WCAG 2.2 automated scan.

## حکم انطباق

این گزارش **گواه انطباق WCAG 2.2 نیست**. آزمون ساختاری و Material 3 اجرا شده، اما audit پویا و manual assistive-tech در browser لازم است. در نسخه Pre-release هیچ امتیاز یا PASS ساختگی برای axe، screen reader یا keyboard E2E ثبت نشده است.

## چک‌لیست لازم پیش از Production

1. اجرای `npm run test:e2e` روی Chromium، Firefox و WebKit.
2. اجرای موبایل با `E2E_MOBILE=1` و viewportهای فهرست‌شده.
3. افزودن/اجرای axe scan روی صفحات اصلی، modalها، فرم‌ها و نمودارها.
4. پیمایش همه عملیات با Tab/Shift+Tab/Enter/Escape و بررسی focus trap/restore.
5. بررسی NVDA یا VoiceOver برای فرم‌ها، وضعیت‌های success/error و نمودارها.
6. سنجش contrast و touch target در هر theme و state.
7. ثبت defectهای یافته‌شده و اجرای دوباره Regression پس از اصلاح.
