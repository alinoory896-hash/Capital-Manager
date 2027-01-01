'use strict';
const { test, expect } = require('@playwright/test');

test('boots without page errors and keeps the mobile tab bar', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/index.html');
  await expect(page.locator('#view h1.pt')).toBeVisible();
  expect((await page.locator('#tabs').boundingBox()).height).toBeGreaterThanOrEqual(64);
  expect(errors).toEqual([]);
});
