'use strict';
const { test, expect } = require('@playwright/test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const APP = pathToFileURL(path.join(__dirname, '..', '..', 'index.html')).href;

test.beforeEach(async ({ page }) => {
  await page.goto(APP);
  await page.evaluate(async () => { await Accounts.add('a', 'bank', 10000); render(); });
});

test('داده رمزشده پس از بارگذاری دوباره با رمز باز می‌شود', async ({ page }) => {
  await page.evaluate(async () => { await DB.withVaultLock(() => Vault.enable('password123', getVaultKeys())); });
  await page.reload();
  await page.locator('input[type=password]').first().fill('password123');
  await page.locator('input[type=password]').first().press('Enter');
  await expect.poll(() => page.evaluate(() => DB.get().accounts.length)).toBe(1);
  expect(await page.evaluate(() => localStorage.getItem('capital-manager-v1').startsWith('E1:'))).toBe(true);
});

test('مورد برنامه‌ریزی‌شده دوباره پیشنهاد نمی‌شود و در تقویم هست', async ({ page }) => {
  const counts = await page.evaluate(async () => {
    const [y, m] = Calc.isoToJ(Calc.todayIso()).split('/').map(Number);
    for (let back = 1; back <= 3; back++) {
      const n = y * 12 + (m - 1) - back;
      const date = Calc.jToIso(Math.floor(n / 12) + '/' + String(n % 12 + 1).padStart(2, '0') + '/10');
      await Tx.add({ type: 'expense', title: 'اجاره', amount: 1000, date, accountId: DB.get().accounts[0].id, toAccountId: '', category: '', ref: '', tags: '' });
    }
    const before = recurringSuggestions().length;
    await Cal.addPlanned('expense', 'اجاره', 1000, '2027-06-01');
    window.ics = ''; Backup.dl = (name, data) => { window.ics = data; };
    ACTIONS['export-ics']();
    return [before, recurringSuggestions().length];
  });
  expect(counts).toEqual([1, 0]);
  await page.getByRole('button', { name: 'دریافت فایل' }).click();
  await expect.poll(() => page.evaluate(() => window.ics)).toContain('اجاره');
});
