/* مرحله ۴: خرید دارایی از حساب و تکرارهای آینده در تقویم */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const files = ['calculations', 'storage-idb', 'vault', 'database', 'accounts', 'transactions', 'installments', 'debts', 'capital', 'savings', 'categories', 'calendar'];
const KEY = 'capital-manager-v1';

function makeEnv(stored) {
  const store = new Map(stored ? [[KEY, JSON.stringify(stored)]] : []);
  const ctx = {
    console: { log() {}, warn() {}, error() {}, debug() {} },
    localStorage: {
      getItem: k => store.has(k) ? store.get(k) : null,
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k),
      key: i => [...store.keys()][i] || null,
      get length() { return store.size; }
    },
    TextEncoder, TextDecoder, structuredClone, indexedDB: undefined
  };
  const context = vm.createContext(ctx);
  for (const f of files) vm.runInContext(read('js/' + f + '.js'), context, { filename: f });
  return vm.runInContext('({ Calc, DB, Accounts, Tx, Debts, Inst, Savings, Budgets, Capital, Cal })', context);
}
const clone = x => JSON.parse(JSON.stringify(x));
const balance = X => X.Accounts.balance(X.DB.get().accounts[0]);

let pass = 0, fail = 0;
async function test(name, fn) {
  try { await fn(); pass++; } catch (e) { fail++; console.error('FAIL', name, '->', e && e.message || e); }
}
async function seeded() {
  const X = makeEnv();
  await X.Accounts.add('بانک', 'bank', 1000000);
  return { X, acc: X.DB.get().accounts[0].id, today: X.Calc.todayIso() };
}
const buy = (X, acc, amount = 300000, type = 'gold', current = 0) => X.Capital.addAsset('سکه', type, amount, current, X.Calc.todayIso(), '', acc);

(async () => {
  await test('خرید از حساب نقد را کم می‌کند و ارزش خالص ثابت می‌ماند', async () => {
    const { X, acc } = await seeded();
    const before = X.Capital.summary().netWorth;
    await buy(X, acc);
    assert.strictEqual(balance(X), 700000);
    assert.strictEqual(X.DB.get().assets[0].current, 300000);
    assert.strictEqual(X.Capital.summary().netWorth, before);
  });

  await test('تراکنش خرید از دفتر تراکنش‌ها ویرایش یا ابطال نمی‌شود', async () => {
    const { X, acc } = await seeded();
    await buy(X, acc);
    const t = X.DB.get().transactions[0];
    assert.ok(!X.Tx.editable(t) && !X.Tx.canVoid(t));
    await assert.rejects(async () => X.Tx.voidTx(t.id, 'x'));
  });

  await test('موجودی ناکافی، حساب نقدی و مبلغ صفر هیچ چیزی ثبت نمی‌کنند', async () => {
    const { X, acc } = await seeded();
    const before = JSON.stringify(X.DB.get());
    for (const args of [[2000000, 'gold'], [1000, 'cash'], [0, 'gold', 5000]]) {
      await assert.rejects(async () => buy(X, acc, ...args));
      assert.strictEqual(JSON.stringify(X.DB.get()), before);
    }
  });

  await test('حذف دارایی: «برنگردد» موجودی را تغییر نمی‌دهد و «برگردد» خرید را ابطال می‌کند', async () => {
    for (const [refund, expected] of [[false, 700000], [true, 1000000]]) {
      const { X, acc } = await seeded();
      await buy(X, acc);
      await X.Capital.removeAsset(X.DB.get().assets[0].id, refund);
      assert.strictEqual(balance(X), expected);
      assert.strictEqual(X.DB.get().assets.length, 0);
    }
  });

  await test('بدون حساب پرداخت رفتار قبلی حفظ می‌شود', async () => {
    const { X } = await seeded();
    await X.Capital.addAsset('خانه', 'realestate', 500, 900, '', '');
    assert.strictEqual(X.DB.get().transactions.length, 0);
    assert.strictEqual(balance(X), 1000000);
  });

  await test('دارایی خراب: خرید حفظ و پیوندش برداشته می‌شود', async () => {
    const { X, acc } = await seeded();
    await buy(X, acc);
    const data = clone(X.DB.get());
    data.assets[0].current = -5;
    const Y = makeEnv(data);
    assert.strictEqual(balance(Y), 700000);
    if (Y.DB.get().quarantine.length) assert.ok(!Y.DB.get().transactions[0].assetOf);
  });

  await test('تقویم تکرارهای بعدی را فقط تا تاریخ خواسته‌شده و جدا از رکورد اصلی می‌سازد', async () => {
    const { X, acc } = await seeded();
    await X.Savings.addRecurring({ kind: 'expense', title: 'اجاره', amount: 10, period: 'weekly', accountId: acc, category: '', nextDate: '2026-01-01' });
    assert.strictEqual(X.Cal.all().filter(e => e.kind === 'rec-expense').length, 1);
    const ev = X.Cal.all('2026-01-31').filter(e => e.kind === 'rec-expense');
    assert.strictEqual(ev.map(e => e.date).join(), '2026-01-01,2026-01-08,2026-01-15,2026-01-22,2026-01-29');
    assert.strictEqual(ev.filter(e => e.projected).length, 4);
    assert.strictEqual(X.DB.get().recurring[0].nextDate, '2026-01-01');
  });

  console.log(`\nنتیجه P34 (phase 4): ${pass} موفق، ${fail} ناموفق`);
  if (fail) process.exit(1);
})();
