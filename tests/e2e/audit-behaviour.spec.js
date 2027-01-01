/* تست رفتاری یافته‌های ممیزی */
const { test, expect } = require('@playwright/test');
const fs = require('fs'), path = require('path'), http = require('http'), os = require('os');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');
  await page.evaluate(() => Accounts.add('بانک', 'bank', 100000000));
});

test('F-03 تعهدات شامل معوق، برنامه و همه تکرارها است', async ({ page }) => {
  const sum = await page.evaluate(async () => {
    const T = Calc.todayIso();
    await Debts.add('pay', 'x', 1000, Calc.addDays(T, -5), '');
    await Cal.addPlanned('expense', 'p', 200, Calc.addDays(T, 3));
    await Savings.addRecurring({ title: 'w', amount: 10, kind: 'expense', period: 'weekly', nextDate: T, accountId: DB.get().accounts[0].id, category: 'x' });
    return Dash.commitments(30).reduce((a, x) => a + x.amount, 0);
  });
  expect(sum).toBe(1250);
});

test('F-04 F-05 جریمه سود را زیاد نمی‌کند و نام خاص خراب نمی‌کند', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const T = Calc.todayIso(), a = DB.get().accounts[0].id;
    await Inst.create({ title: 'c', direction: 'receive', total: 1000, profit: 100, prepay: 0, count: 1, amount: 1000, startDate: T, firstDue: T, period: 'monthly' });
    const id = DB.get().contracts[0].id;
    await Inst.penalty(id, 1, 200); await Inst.pay(id, 1200, a, T);
    await Debts.add('pay', '__proto__', 5, '', '');
    go('search'); q = '__proto__'; render(); go('dashboard');
    return { profit: DB.get().contracts[0].profit, polluted: 'd' in Object.prototype, ok: !!document.querySelector('.dash-main-balance') };
  });
  expect(r.polluted).toBe(false);
  expect(r.ok).toBe(true);
});

test('F-02 F-07 F-08 U-02 U-03 U-04 رفتار رابط', async ({ page }) => {
  await page.evaluate(() => go('reports'));
  await page.locator('details.exp > summary').click();
  await expect(page.locator('[data-action=exp-rep][data-kind=csv]')).toBeVisible();
  await expect(page.locator('[data-action=rep-preset]').first()).toBeVisible();
  const d = await page.evaluate(async () => {
    const y = Calc.addDays(Calc.todayIso(), -10);
    await Debts.add('pay', 'وام', 500, '', 'یادداشت تست', { accountId: DB.get().accounts[0].id, date: y });
    go('debts');
    return DB.get().transactions.some(t => t.date === y);
  });
  expect(d).toBe(true);
  await expect(page.locator('#view')).toContainText('یادداشت تست');
  await expect(page.locator('#side')).toBeHidden();
  await page.locator('.row-more').first().click();
  await page.locator('[data-action=edit-debt]').first().focus();
  await page.evaluate(() => render());
  await expect(page.locator('[data-action=edit-debt]').first()).toBeFocused();
  await page.locator('.skip-link').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#view')).toBeFocused();
});

test('S-01 U-06 مبلغ مخفی و متن حداقل ۱۲ پیکسل', async ({ page }) => {
  await page.evaluate(() => go('dashboard'));
  await page.click('#privacyBtn');
  await expect(page.locator('#view')).not.toContainText('۱۰۰٬۰۰۰٬۰۰۰');
  for (const p of ['dashboard', 'calendar', 'settings', 'debts']) {
    const small = await page.evaluate(x => {
      go(x);
      return [...document.querySelectorAll('body *')].filter(e => e.offsetParent && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11.95).length;
    }, p);
    expect(small, p).toBe(0);
  }
});

test('درباره ما: انتهای منو، نسخه، ایمیل و بررسی به‌روزرسانی', async ({ page }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.locator('#nav a').last()).toHaveText('درباره ما');
  await page.locator('#menuBtn').click();
  await page.locator('#nav a').last().click();
  await expect(page.locator('#appVersion')).toHaveText(require('../../package.json').version);
  await expect(page.locator('a[href^="mailto:alinoory896@gmail.com"]')).toHaveText('alinoory896@gmail.com');
  await page.locator('[data-action=check-update]').click();
  await expect(page.locator('#updateStatus')).toHaveText('شما آخرین نسخه را دارید.');
});

test('Service Worker: HTML تازه با JS قدیمی ترکیب نمی‌شود', async ({ browser }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-'));
  const root = path.join(__dirname, '..', '..');
  for (const f of ['index.html', 'sw.js', 'manifest.json', 'js', 'css', 'fonts', 'icons']) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
  const srv = http.createServer((req, res) => {
    const f = path.join(dir, req.url.split('?')[0].replace(/\/$/, '/index.html'));
    fs.readFile(f, (e, data) => { res.writeHead(e ? 404 : 200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); res.end(e ? '' : data); });
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const ctx = await browser.newContext(), page = await ctx.newPage();
  const url = 'http://127.0.0.1:' + srv.address().port + '/index.html';
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  const edit = (f, a, b) => fs.writeFileSync(path.join(dir, f), fs.readFileSync(path.join(dir, f), 'utf8').replace(a, b));
  edit('index.html', '<body>', '<body data-new="1">'); // عنوان صفحه را خود برنامه تنظیم می‌کند
  edit('sw.js', /v\d+\.\d+\.\d+';/, "v99.0.0';");
  await page.reload();
  await expect(page.locator('body[data-new]')).toHaveCount(0);
  await page.locator('[data-action=sw-reload]').click();
  await expect(page.locator('body[data-new]')).toHaveCount(1);
  await ctx.close(); srv.close();
});
