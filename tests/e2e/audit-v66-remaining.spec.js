const { test, expect } = require('@playwright/test');
test('بازگشت پنجره را می‌بندد و ثبت واقعی تاریخ انتخابی را ذخیره می‌کند', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(async () => {
    await Accounts.add('a', 'bank', 1000000);
    await Cal.addPlanned('expense', 'p', 100, Calc.todayIso());
    go('accounts'); go('calendar');
  });
  await page.click('[data-action=real-plan]');
  await page.goBack();
  await expect(page.locator('.ov')).toHaveCount(0);
  expect(await page.evaluate(() => window.location.hash)).toBe('#calendar');
  const date = await page.evaluate(async () => {
    const y = Calc.addDays(Calc.todayIso(), -2);
    await Cal.realize(DB.get().planned[0].id, DB.get().accounts[0].id, y);
    return DB.get().transactions[0].date === y;
  });
  expect(date).toBe(true);
});
