'use strict';
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const APP = pathToFileURL(path.join(__dirname, '..', '..', 'index.html')).href;

test.beforeEach(async ({ page }) => {
  await page.goto(APP);
  await page.evaluate(async () => { await Accounts.add('a', 'bank', 10000); render(); });
});

test('واگرد حساب حذف‌شده را برمی‌گرداند', async ({ page }) => {
  await page.evaluate(() => { const b = document.createElement('button'); b.dataset.action = 'del-acc'; b.dataset.id = DB.get().accounts[0].id; b.id = 't'; b.textContent = 't'; document.body.prepend(b); });
  await page.locator('#t').click();
  await page.getByRole('button', { name: 'حذف', exact: true }).click();
  await expect.poll(() => page.evaluate(() => DB.get().accounts.length)).toBe(0);
  await page.locator('.undo-bar button').click();
  await expect.poll(() => page.evaluate(() => DB.get().accounts.length)).toBe(1);
});

test('ترتیب داشبورد پس از بارگذاری دوباره می‌ماند', async ({ page }) => {
  await page.evaluate(() => { dashMove('month', -1); render(); });
  await page.reload();
  await expect(page.locator('.dash-h').first()).toHaveText('این ماه');
});

test('تب نوع تراکنش مقدارها را نگه می‌دارد و ثبت و بعدی کار می‌کند', async ({ page }) => {
  await page.evaluate(() => { quickTx('expense'); });
  await page.locator('.ov [name=amount]').fill('500');
  await page.locator('.ov [name=title]').fill('x');
  await page.locator('[data-tab=income]').click();
  await expect(page.locator('.ov [name=title]')).toHaveValue('x');
  await page.locator('.ov [data-next]').click();
  await expect.poll(() => page.evaluate(() => DB.get().transactions.map(t => t.type))).toEqual(['income']);
  await expect(page.locator('.tx-tabs')).toBeVisible();
});

test('خطوط ICS از ۷۵ بایت بلندتر نیستند', async ({ page }) => {
  await page.evaluate(async () => {
    await Debts.add('recv', 'عنوان بسیار طولانی '.repeat(5), 1000, '2027-06-01', '', null);
    window.ics = ''; Backup.dl = (n, data) => { window.ics = data; };
    ACTIONS['export-ics']();
  });
  await page.getByRole('button', { name: 'دریافت فایل' }).click();
  await expect.poll(() => page.evaluate(() => window.ics)).toContain('SUMMARY');
  for (const line of (await page.evaluate(() => window.ics)).split('\r\n')) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
});
