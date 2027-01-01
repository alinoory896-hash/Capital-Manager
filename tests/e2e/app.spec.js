/* اسکریپت تست E2E با Playwright و ممیزی axe-core (P3-6)
   نحوه اجرا: npm install && npx playwright install chromium && npm run test:e2e
   وب‌سرور محلی توسط playwright.config.js راه‌اندازی می‌شود.
*/
const { test, expect } = require('@playwright/test');
const AxeBuilder = require('@axe-core/playwright').default;

const URL = '/index.html';

/* در موبایل پیوندهای منو داخل کشوی کناری‌اند؛ اول کشو باز می‌شود */
async function nav(page, id) {
  await expect(page.locator('#view h1.pt')).toBeVisible();
  const size = page.viewportSize();
  if (size && size.width < 768) await page.locator('[data-action="menu"]:visible').first().click();
  await page.click(`#nav a[data-id="${id}"]`);
}

test('حساب، ثبت هزینه، ابطال نرم تراکنش و ممیزی axe', async ({ page }) => {
  await page.goto(URL);
  await expect(page.locator('h1.pt')).toContainText('داشبورد');

  // ساخت حساب
  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'بانک تست');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '1000000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');
  await expect(page.locator('table')).toContainText('بانک تست');

  // ثبت تراکنش هزینه از دسترسی سریع
  await page.click('#fab');
  await page.click('button[data-q="expense"]');
  await page.fill('.ov form input[name="title"]', 'خرید آزمایشی');
  await page.fill('.ov form input[name="amount"]', '200000');
  await page.click('.ov form button[type="submit"]');
  await nav(page, 'transactions');
  await expect(page.locator('#view')).toContainText('۲۰۰٬۰۰۰');

  // بازکردن ردیف کشویی و حذف نرم تراکنش
  await page.click('.tx-item summary');
  await page.click('button[data-action="void-tx"]');
  await page.click('.ov button[data-ok]');
  await expect(page.locator('#toast')).toContainText('ابطال شد');

  // بررسی دسترس‌پذیری پایه با axe-core
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('همگام‌سازی دو تب: مشاهده تغییر مالی ثبت‌شده در تب دیگر', async ({ browser }) => {
  const ctx = await browser.newContext();
  const p1 = await ctx.newPage();
  const p2 = await ctx.newPage();
  await p1.goto(URL);
  await p2.goto(URL);

  await nav(p1, 'accounts');
  await p1.fill('form[data-submit="add-acc"] input[name="name"]', 'حساب تب اول');
  await p1.click('form[data-submit="add-acc"] button[type="submit"]');
  await expect(p1.locator('table')).toContainText('حساب تب اول');

  await nav(p2, 'accounts');
  await expect(p2.locator('table')).toContainText('حساب تب اول');
  await ctx.close();
});

test('تم High Contrast، تفکیک PIN/Vault و ممیزی پایه axe', async ({ page }) => {
  await page.goto(URL);
  await nav(page, 'settings');
  await expect(page.locator('#view')).toContainText('قفل پین (فقط UI)');
  await expect(page.locator('#view')).toContainText('رمزنگاری داده‌ها (Vault)');
  const hcBtn = page.locator('button[data-action="toggle-hc"]');
  await hcBtn.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'hc');
  await expect(hcBtn).toHaveAttribute('aria-pressed', 'true');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('Backup/Restore: فایل Strict با تم HC بازیابی می‌شود و داده مالی حفظ می‌ماند', async ({ page }) => {
  await page.goto(URL);
  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'حساب نسخه پشتیبان');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '2500000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');

  // ثبت فرم غیرهمزمان است (Web Lock)؛ پیش از ساخت پشتیبان منتظر اعمال آن بمان
  await expect.poll(() => page.evaluate(() => DB.get().accounts.length)).toBe(1);
  const backup = await page.evaluate(async () => {
    const data = structuredClone(DB.get());
    // سازگاری backward-compatible با فایل‌هایی که مقدار legacy theme=hc دارند.
    data.settings.theme = 'hc';
    const envelope = await Backup.buildBackupEnvelopeAsync(data);
    const errors = DB.validate(envelope, { strict: true });
    if (errors.length) throw new Error(errors.join('\n'));
    return JSON.stringify(envelope);
  });

  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'حساب بعد از تهیه پشتیبان');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '100000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');
  await expect.poll(() => page.evaluate(() => DB.get().accounts.length)).toBe(2);
  await nav(page, 'settings');
  await page.locator('input[data-change="restore-file"]').setInputFiles({
    name: 'high-contrast-backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(backup, 'utf8')
  });
  await page.locator('.ov button[data-ok]').click();
  await expect(page.locator('#toast')).toContainText('بازیابی با موفقیت انجام شد');
  await nav(page, 'accounts');
  await expect(page.locator('#view')).toContainText('حساب نسخه پشتیبان');
  await expect(page.locator('#view')).not.toContainText('حساب بعد از تهیه پشتیبان');
});

test('Backup رمزگذاری‌شده: خروجی AES-GCM دریافت و با رمز درست بازیابی می‌شود', async ({ page }) => {
  await page.goto(URL);
  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'حساب رمزنگاری');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '700000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');
  await nav(page, 'settings');

  await page.click('.set-tabs button:has-text("پشتیبان")');
  const downloadPromise = page.waitForEvent('download');
  await page.click('button[data-action="export-json-enc"]');
  await page.locator('.ov input[name="pw"]').fill('strong-backup-password');
  await page.locator('.ov input[name="pw2"]').fill('strong-backup-password');
  await page.locator('.ov form button[type="submit"]').click();
  const download = await downloadPromise;
  const backupPath = await download.path();
  expect(backupPath).toBeTruthy();

  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'حساب جدید');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '100000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');
  await nav(page, 'settings');
  await page.locator('input[data-change="restore-file"]').setInputFiles(backupPath);
  await page.locator('.ov button[data-ok]').click();
  await page.locator('.ov input[name="pw"]').fill('strong-backup-password');
  await page.locator('.ov form button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('بازیابی با موفقیت انجام شد');
  await nav(page, 'accounts');
  await expect(page.locator('#view')).toContainText('حساب رمزنگاری');
  expect(await page.evaluate(() => DB.get().accounts.some(a => a.name === 'حساب جدید'))).toBe(false);
});

test('قرارداد اقساطی: ساخت قرارداد، مشاهده اقساط و ثبت پرداخت روی حساب', async ({ page }) => {
  await page.goto(URL);
  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'حساب دریافت اقساط');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '0');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');

  await nav(page, 'installments');
  const form = page.locator('form[data-submit="add-contract"]');
  await form.locator('input[name="title"]').fill('قرارداد آزمون E2E');
  await form.locator('input[name="party"]').fill('طرف قرارداد');
  const next = () => form.getByRole('button', { name: 'مرحله بعد' }).click();
  await next();
  await form.locator('input[name="total"]').fill('2000000');
  await next();
  await form.locator('input[name="count"]').fill('2');
  await form.locator('input[name="amount"]').fill('1000000');
  await form.locator('button[type="submit"]').click();
  await expect(page.locator('#view')).toContainText('قرارداد آزمون E۲E');
  await page.locator('button[data-action="toggle-contract"]').click();
  await page.locator('.inst-row button[data-action="pay-inst"][data-n="1"]').click();
  await page.locator('.ov input[name="a"]').fill('1000000');
  await page.locator('.ov form button[type="submit"]').click();
  await expect(page.locator('#view')).toContainText('پرداخت شده');
  const totals = await page.evaluate(() => ({
    paid: DB.get().contracts[0].installments[0].payments.reduce((sum, p) => sum + (p.voidedAt ? 0 : p.amount), 0),
    linked: DB.get().transactions.some(t => t.type === 'installment_in' && t.amount === 1000000)
  }));
  expect(totals).toEqual({ paid: 1000000, linked: true });
});

test('Vault: فعال‌سازی، بررسی ciphertext در هر دو مخزن، unlock و خاموش‌سازی', async ({ page }) => {
  await page.goto(URL);
  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'حساب Vault');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '900000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');
  await nav(page, 'settings');
  await page.click('.set-tabs button:has-text("امنیت")');
  await page.click('button[data-action="vault-toggle"]');
  await page.locator('.ov input[name="a"]').fill('strong-vault-password');
  await page.locator('.ov input[name="b"]').fill('strong-vault-password');
  await page.locator('.ov form button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('رمزنگاری روشن شد');

  const raw = await page.evaluate(async () => ({
    local: localStorage.getItem('capital-manager-v1'),
    idb: await IDBStore.get('capital-manager-v1')
  }));
  expect(raw.local).toMatch(/^E1:/);
  expect(raw.idb).toMatch(/^E1:/);

  await page.reload();
  await page.locator('#vaultLock input[type="password"]').fill('strong-vault-password');
  await page.locator('#vaultLock button[type="submit"]').click();
  await expect(page.locator('#vaultLock')).toHaveCount(0);
  await nav(page, 'settings');
  await page.click('.set-tabs button:has-text("امنیت")');
  await page.click('button[data-action="vault-toggle"]');
  await page.locator('.ov input[name="p"]').fill('strong-vault-password');
  await page.locator('.ov form button[type="submit"]').click();
  await expect(page.locator('#toast')).toContainText('رمزنگاری خاموش شد');
  const plain = await page.evaluate(async () => ({ local: localStorage.getItem('capital-manager-v1'), idb: await IDBStore.get('capital-manager-v1') }));
  expect(plain.local).not.toMatch(/^E1:/);
  expect(plain.idb).not.toMatch(/^E1:/);
});

test('قفل چندتب: گذار Vault و commit مالی روی Web Lock مشترک سریالی می‌شوند', async ({ browser }) => {
  const context = await browser.newContext();
  const p1 = await context.newPage();
  const p2 = await context.newPage();
  await p1.goto(URL);
  await p2.goto(URL);

  // نگه‌داشتن قفل transition در تب اول تا ثبت تب دوم واقعاً در صف قرار بگیرد.
  await p1.evaluate(() => {
    let release;
    const gate = new Promise(resolve => { release = resolve; });
    window.__releaseVaultGate = release;
    window.__vaultTransitionTask = DB.withVaultLock(async () => {
      window.__vaultTransitionEntered = true;
      await gate;
      window.__vaultTransitionExited = true;
    });
  });
  await p1.waitForFunction(() => window.__vaultTransitionEntered === true);

  await p2.evaluate(() => {
    window.__financialCommitCompleted = false;
    window.__financialCommitTask = DB.commitWithLock(state => {
      state.settings.alertDays = 19;
      window.__financialCommitCompleted = true;
    });
  });
  await p2.waitForTimeout(150);
  expect(await p2.evaluate(() => window.__financialCommitCompleted)).toBe(false);

  await p1.evaluate(() => window.__releaseVaultGate());
  await p1.evaluate(() => window.__vaultTransitionTask);
  await p2.evaluate(() => window.__financialCommitTask);
  await p1.waitForFunction(() => DB.get().settings.alertDays === 19);
  const state = await p2.evaluate(() => ({
    alertDays: DB.get().settings.alertDays,
    rev: DB.get().rev,
    accountCount: DB.get().accounts.length
  }));
  expect(state.alertDays).toBe(19);
  expect(state.rev).toBeGreaterThan(0);
  await context.close();
});

test('تم و هدرهای دفاعی: تغییر تم revision مالی را عوض نمی‌کند و هدرهای test server حاضرند', async ({ page }) => {
  const response = await page.request.get('/index.html');
  expect(response.status()).toBe(200);
  const headers = response.headers();
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");

  await page.goto(URL);
  const before = await page.evaluate(() => DB.get().rev);
  await nav(page, 'settings');
  await page.locator('button[data-action="toggle-hc"]').click();
  const after = await page.evaluate(() => DB.get().rev);
  expect(after).toBe(before);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'hc');
});

test('ثبت سریع: چیپ‌های مبلغ و کنترل سرصفحه روزانه', async ({ page }) => {
  await page.goto(URL);
  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'بانک چیپ');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '500000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');
  await page.click('#fab');
  await page.click('button[data-q="expense"]');
  await page.fill('.ov form input[name="title"]', 'خرید سریع');
  await page.click('.ov .amt-chip[data-amt="100000"]');
  await page.click('.ov form button[type="submit"]');
  await nav(page, 'transactions');
  await expect(page.locator('.tx-day-head').first()).toContainText('امروز');
});

test('میانبر Ctrl+K به صفحه جستجو می‌رود', async ({ page }) => {
  await page.goto(URL);
  await page.keyboard.press('Control+k');
  await expect(page.locator('#search')).toBeFocused();
});

test('تکرار یک‌کلیکی تراکنش و آرشیو هدف پس‌انداز', async ({ page }) => {
  await page.goto(URL);
  await nav(page, 'accounts');
  await page.fill('form[data-submit="add-acc"] input[name="name"]', 'بانک آرشیو');
  await page.fill('form[data-submit="add-acc"] input[name="opening"]', '500000');
  await page.click('form[data-submit="add-acc"] button[type="submit"]');
  await nav(page, 'capital');
  await page.fill('form[data-submit="add-goal"] input[name="title"]', 'لپ‌تاپ');
  await page.fill('form[data-submit="add-goal"] input[name="target"]', '1000000');
  await page.click('form[data-submit="add-goal"] button[type="submit"]');
  await page.click('button[data-action="archive-goal"]');
  await expect(page.locator('#view')).toContainText('آرشیو شده');
  await page.click('button[data-action="unarchive-goal"]');
  await expect(page.locator('#view')).not.toContainText('آرشیو شده');
});


test('IndexedDB بومی مرورگر: abort تراکنش، مقدار commit‌شده را تغییر نمی‌دهد', async ({ page }) => {
  await page.goto(URL);
  const persisted = await page.evaluate(async () => {
    const key = `cm-native-abort-${Date.now()}`;
    if (await IDBStore.set(key, 'committed') !== true) throw new Error('native IDB setup failed');
    const db = await IDBStore.open();
    const tx = db.transaction(IDBStore.STORE_NAME, 'readwrite');
    tx.objectStore(IDBStore.STORE_NAME).put('must-not-commit', key);
    const aborted = new Promise((resolve, reject) => {
      tx.onabort = () => resolve(true);
      tx.oncomplete = () => reject(new Error('aborted transaction unexpectedly completed'));
    });
    tx.abort();
    await aborted;
    const value = await IDBStore.get(key);
    await IDBStore.remove(key);
    return value;
  });
  expect(persisted).toBe('committed');
});

test('Wipe واقعی: کلیدهای امنیتی و orphanهای IndexedDB حذف و ترجیحات ظاهری حفظ می‌شوند', async ({ page }) => {
  await page.goto(URL);
  const result = await page.evaluate(async () => {
    const messages = [];
    UI.confirm = async () => true;
    UI.ask = async () => ({ w: 'حذف' });
    UI.toast = message => messages.push(String(message));
    localStorage.setItem('capital-manager-pin-lock-2', '4');
    localStorage.setItem('capital-manager-vault-lock-2', '9999999999999');
    localStorage.setItem('capital-manager-theme', 'dark');
    if (await IDBStore.set('test-wipe-orphan', 'sensitive') !== true) throw new Error('orphan setup failed');
    await wipe();
    const keys = await IDBStore.keys();
    const stored = JSON.parse(await IDBStore.get(DB.KEY));
    return {
      keys: keys.map(String).sort(),
      pin: localStorage.getItem('capital-manager-pin-lock-2'),
      vault: localStorage.getItem('capital-manager-vault-lock-2'),
      theme: localStorage.getItem('capital-manager-theme'),
      transactions: stored.transactions.length,
      accounts: stored.accounts.length,
      messages
    };
  });
  expect(result.keys).toEqual([`${'capital-manager-v1'}:rev`, 'capital-manager-v1'].sort());
  expect(result.pin).toBeNull();
  expect(result.vault).toBeNull();
  expect(result.theme).toBe('dark');
  expect(result.transactions).toBe(0);
  expect(result.accounts).toBe(0);
  expect(result.messages).toContain('همه داده‌ها با موفقیت پاک شد');
});

test('Wipe واقعی در شکست تراکنش گروهی IndexedDB نباید موفقیت اعلام کند', async ({ page }) => {
  await page.goto(URL);
  const result = await page.evaluate(async () => {
    const messages = [];
    UI.confirm = async () => true;
    UI.ask = async () => ({ w: 'حذف' });
    UI.toast = message => messages.push(String(message));
    await IDBStore.set('test-wipe-failure-orphan', 'sensitive');
    const replaceMany = IDBStore.replaceMany;
    IDBStore.replaceMany = async () => false;
    let failed = false;
    try { await wipe(); } catch (_) { failed = true; }
    IDBStore.replaceMany = replaceMany;
    return {
      failed,
      orphan: await IDBStore.get('test-wipe-failure-orphan'),
      success: messages.includes('همه داده‌ها با موفقیت پاک شد')
    };
  });
  expect(result.failed).toBe(true);
  expect(result.orphan).toBe('sensitive');
  expect(result.success).toBe(false);
});

test('ماتریس Responsive عرض‌های 320 تا 1920: صفحه overflow افقی ندارد', async ({ page }) => {
  await page.goto(URL);
  for (const width of [320, 360, 375, 390, 414, 480, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(30);
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      document: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth)
    }));
    expect(dimensions.document, `horizontal overflow at ${width}px: ${JSON.stringify(dimensions)}`).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
});

// فرم‌ها و کارت‌های تنظیمات به‌صورت پیش‌فرض جمع‌شده‌اند (polish.js)؛ تست‌ها آن‌ها را باز می‌کنند.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    new MutationObserver(() => document.querySelectorAll('details.box:not([open])').forEach(d => { d.open = true; }))
      .observe(document, { childList: true, subtree: true });
  });
});
